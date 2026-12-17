package main

import (
	"bufio"
	"bytes"
	"crypto/sha256"
	"crypto/tls"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unicode/utf16"
)

type lcuCredentials struct {
	Port  int
	Token string
}

type lcuSummoner struct {
	PUUID       string `json:"puuid"`
	SummonerID  int64  `json:"summonerId"`
	GameName    string `json:"gameName"`
	TagLine     string `json:"tagLine"`
	DisplayName string `json:"displayName"`
}

type lcuRegionLocale struct {
	Region string `json:"region"`
	Locale string `json:"locale"`
}

type lcuClashPlayer struct {
	BracketID int64 `json:"bracketId"`
	RosterID  int64 `json:"rosterId"`
	TeamID    int64 `json:"teamId"`
}

type lcuBracketMatch struct {
	ID           int64  `json:"id"`
	Round        int    `json:"round"`
	RosterID1    int64  `json:"rosterId1"`
	RosterID2    int64  `json:"rosterId2"`
	WinnerID     int64  `json:"winnerId"`
	Status       string `json:"status"`
	StartTimeMs  int64  `json:"startTimeMs"`
	LoserBracket bool   `json:"loserBracket"`
}

type lcuBracket struct {
	ID                int64             `json:"id"`
	TournamentID      int64             `json:"tournamentId"`
	CurrentRound      int               `json:"currentRound"`
	CurrentLoserRound int               `json:"currentLoserRound"`
	Matches           []lcuBracketMatch `json:"matches"`
	Rosters           []json.RawMessage `json:"rosters"`
}

type lcuRosterMember struct {
	PUUID      string `json:"puuid"`
	SummonerID int64  `json:"summonerId"`
	Position   string `json:"position"`
	Role       string `json:"role"`
}

type lcuRoster struct {
	ID        int64             `json:"id"`
	Name      string            `json:"name"`
	ShortName string            `json:"shortName"`
	IconID    int               `json:"iconId"`
	Tier      int               `json:"tier"`
	Members   []lcuRosterMember `json:"members"`
}

type SyncMember struct {
	GameName   string `json:"gameName"`
	TagLine    string `json:"tagLine"`
	Position   string `json:"position"`
	Role       string `json:"role"`
	SummonerID string `json:"summonerId,omitempty"`
}

type SyncTeam struct {
	TeamID         string       `json:"teamId"`
	Name           string       `json:"name"`
	ShortName      string       `json:"shortName"`
	IconID         int          `json:"iconId"`
	Tier           int          `json:"tier"`
	IsOwnTeam      bool         `json:"isOwnTeam"`
	IsNextOpponent bool         `json:"isNextOpponent"`
	Members        []SyncMember `json:"members"`
}

type SyncMatch struct {
	MatchID      string `json:"matchId"`
	Round        int    `json:"round"`
	Team1ID      string `json:"team1Id"`
	Team2ID      string `json:"team2Id"`
	WinnerID     string `json:"winnerId,omitempty"`
	Status       string `json:"status"`
	LoserBracket bool   `json:"loserBracket,omitempty"`
}

type SyncPayload struct {
	BracketID          string      `json:"bracketId"`
	TournamentID       string      `json:"tournamentId"`
	TournamentName     string      `json:"tournamentName"`
	Region             string      `json:"region"`
	MyTeamID           string      `json:"myTeamId,omitempty"`
	NextOpponentTeamID string      `json:"nextOpponentTeamId,omitempty"`
	CurrentSummoner    string      `json:"currentSummoner,omitempty"`
	Teams              []SyncTeam  `json:"teams"`
	Matches            []SyncMatch `json:"matches"`
	UpdatedAt          int64       `json:"updatedAt"`
}

type HeartbeatPayload struct {
	Connected       bool   `json:"connected"`
	CurrentSummoner string `json:"currentSummoner,omitempty"`
	Region          string `json:"region,omitempty"`
	InClash         bool   `json:"inClash"`
	Timestamp       int64  `json:"timestamp"`
}

type launcherConfig struct {
	ProjectDir string `json:"projectDir"`
}

var (
	portRegex  = regexp.MustCompile(`--app-port=(\d+)`)
	tokenRegex = regexp.MustCompile(`--remoting-auth-token=([A-Za-z0-9_\-]+)`)
)

func main() {
	defaultServer := os.Getenv("CLASHSCOUT_URL")
	if defaultServer == "" {
		defaultServer = "http://localhost:3000"
	}

	serverURL := flag.String("server", defaultServer, "ClashScout backend base URL")
	containerName := flag.String("container", "clashscout", "Docker container name")
	projectFlag := flag.String("project", "", "Path to folder containing docker-compose.yml")
	rebuild := flag.Bool("rebuild", false, "Force docker compose up -d --build")
	noDocker := flag.Bool("no-docker", false, "Skip Docker Desktop & container startup (LCU sync only)")
	noBrowser := flag.Bool("no-browser", false, "Do not automatically open the webapp in browser")
	keepRunning := flag.Bool("keep-running", false, "Keep Docker container running after Ctrl+C")
	lockfilePath := flag.String("lockfile", "", "Optional explicit path to League Client lockfile")
	interval := flag.Duration("interval", 5*time.Second, "LCU polling interval")
	flag.Parse()

	baseServer := strings.TrimRight(*serverURL, "/")
	fmt.Println("====================================================")
	fmt.Println("  ClashScout All-in-One Launcher & LCU Connector")
	fmt.Printf("  Webapp URL    : %s\n", baseServer)
	fmt.Printf("  Poll Interval : %s\n", interval.String())
	fmt.Println("====================================================")

	startedByUs := false
	if !*noDocker {
		fmt.Println("[1/4] Checking Docker Desktop...")
		if err := ensureDockerReady(); err != nil {
			pauseOnError(fmt.Sprintf("Docker Desktop error: %v", err))
			return
		}

		fmt.Printf("[2/4] Starting container '%s'...\n", *containerName)
		started, err := ensureContainerRunning(*containerName, *projectFlag, *rebuild)
		if err != nil {
			pauseOnError(fmt.Sprintf("Failed to start ClashScout container: %v", err))
			return
		}
		startedByUs = started

		fmt.Println("[3/4] Waiting for ClashScout webapp to respond...")
		if err := waitForServerHealth(baseServer, 45*time.Second); err != nil {
			pauseOnError(fmt.Sprintf("Webapp did not respond at %s: %v", baseServer, err))
			return
		}
		fmt.Printf("      Webapp ready at %s\n", baseServer)

		if !*noBrowser {
			openBrowser(baseServer)
		}
	}

	fmt.Println("[4/4] Watching League of Legends client (Press Ctrl+C to stop)...")

	lcuHTTP := &http.Client{
		Timeout: 4 * time.Second,
		Transport: &http.Transport{
			TLSClientConfig: &tls.Config{InsecureSkipVerify: true},
		},
	}
	backendHTTP := &http.Client{Timeout: 8 * time.Second}

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)

	var lastSyncHash string
	var lastHeartbeat time.Time
	var wasConnected bool

	ticker := time.NewTicker(*interval)
	defer ticker.Stop()

	runCycle := func() {
		creds, err := findLCUCredentials(*lockfilePath)
		if err != nil {
			if wasConnected {
				fmt.Println("[LCU] League Client disconnected. Waiting for client...")
				wasConnected = false
			}
			if time.Since(lastHeartbeat) >= 15*time.Second {
				_ = postJSON(backendHTTP, baseServer+"/api/lcu/heartbeat", HeartbeatPayload{
					Connected: false,
					Timestamp: time.Now().UnixMilli(),
				})
				lastHeartbeat = time.Now()
			}
			return
		}

		summoner, err := fetchCurrentSummoner(lcuHTTP, creds)
		if err != nil {
			if wasConnected {
				fmt.Printf("[LCU] Lost connection to client (%v). Waiting...\n", err)
				wasConnected = false
			}
			return
		}

		region := fetchRegion(lcuHTTP, creds)
		fullName := formatRiotID(summoner.GameName, summoner.TagLine, summoner.DisplayName)

		if !wasConnected {
			fmt.Printf("[LCU] Connected as %s (Region: %s, Port: %d)\n", fullName, strings.ToUpper(region), creds.Port)
			wasConnected = true
		}

		payload, inClash, err := buildClashSyncPayload(lcuHTTP, creds, summoner, region)
		if err != nil {
			fmt.Printf("[LCU] Clash check error: %v\n", err)
		}

		if time.Since(lastHeartbeat) >= 15*time.Second {
			_ = postJSON(backendHTTP, baseServer+"/api/lcu/heartbeat", HeartbeatPayload{
				Connected:       true,
				CurrentSummoner: fullName,
				Region:          region,
				InClash:         inClash,
				Timestamp:       time.Now().UnixMilli(),
			})
			lastHeartbeat = time.Now()
		}

		if inClash && payload != nil {
			hash := hashPayload(payload)
			if hash != lastSyncHash {
				payload.UpdatedAt = time.Now().UnixMilli()
				if err := postJSON(backendHTTP, baseServer+"/api/lcu/sync", payload); err != nil {
					fmt.Printf("[SYNC] Failed to push bracket to %s: %v\n", baseServer, err)
				} else {
					lastSyncHash = hash
					fmt.Printf("[SYNC] Pushed bracket %s (%d teams, next opponent: %s)\n",
						payload.BracketID, len(payload.Teams), payload.NextOpponentTeamID)
				}
			}
		}
	}

	runCycle()
	for {
		select {
		case <-sigCh:
			fmt.Println("\n[EXIT] Shutting down ClashScout...")
			if !*noDocker && !*keepRunning && startedByUs {
				fmt.Printf("[EXIT] Stopping container '%s'...\n", *containerName)
				_ = exec.Command("docker", "stop", *containerName).Run()
			}
			return
		case <-ticker.C:
			runCycle()
		}
	}
}

func pauseOnError(msg string) {
	fmt.Println("\n[ERROR]", msg)
	fmt.Print("Press Enter to exit...")
	_, _ = bufio.NewReader(os.Stdin).ReadString('\n')
}

func ensureDockerReady() error {
	if exec.Command("docker", "info").Run() == nil {
		return nil
	}

	if runtime.GOOS != "windows" {
		return fmt.Errorf("Docker daemon is not running")
	}

	dockerDesktopPaths := []string{
		`C:\Program Files\Docker\Docker\Docker Desktop.exe`,
	}
	if localAppData := os.Getenv("LOCALAPPDATA"); localAppData != "" {
		dockerDesktopPaths = append([]string{
			filepath.Join(localAppData, "Programs", "DockerDesktop", "Docker Desktop.exe"),
			filepath.Join(localAppData, "Docker", "Docker Desktop.exe"),
		}, dockerDesktopPaths...)
	}
	if pf := os.Getenv("ProgramFiles"); pf != "" {
		dockerDesktopPaths = append(dockerDesktopPaths, filepath.Join(pf, "Docker", "Docker", "Docker Desktop.exe"))
	}

	launched := false
	for _, p := range dockerDesktopPaths {
		if _, err := os.Stat(p); err == nil {
			fmt.Printf("      Launching Docker Desktop (%s)...\n", p)
			if err := exec.Command(p).Start(); err == nil {
				launched = true
				break
			}
		}
	}
	if !launched {
		return fmt.Errorf("Docker daemon is not running and Docker Desktop.exe was not found")
	}

	fmt.Println("      Waiting for Docker Desktop daemon to become ready...")
	deadline := time.Now().Add(90 * time.Second)
	for time.Now().Before(deadline) {
		time.Sleep(2 * time.Second)
		if exec.Command("docker", "info").Run() == nil {
			return nil
		}
	}
	return fmt.Errorf("timed out waiting for Docker Desktop to start")
}

func ensureContainerRunning(containerName, projectFlag string, rebuild bool) (bool, error) {
	if !rebuild {
		out, err := exec.Command("docker", "inspect", "-f", "{{.State.Running}}", containerName).Output()
		if err == nil {
			state := strings.TrimSpace(string(out))
			if state == "true" {
				fmt.Printf("      Container '%s' is already running.\n", containerName)
				return false, nil
			}
			fmt.Printf("      Found existing container '%s'. Starting...\n", containerName)
			cmd := exec.Command("docker", "start", containerName)
			cmd.Stdout = os.Stdout
			cmd.Stderr = os.Stderr
			if err := cmd.Run(); err != nil {
				return false, err
			}
			return true, nil
		}
	}

	projectDir, err := findProjectDir(projectFlag)
	if err != nil {
		return false, err
	}

	args := []string{"compose", "up", "-d"}
	if rebuild {
		args = append(args, "--build")
	}
	fmt.Printf("      Running 'docker %s' in %s\n", strings.Join(args, " "), projectDir)
	cmd := exec.Command("docker", args...)
	cmd.Dir = projectDir
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if err := cmd.Run(); err != nil {
		return false, err
	}
	return true, nil
}

func findProjectDir(explicit string) (string, error) {
	hasCompose := func(dir string) bool {
		if dir == "" {
			return false
		}
		_, err := os.Stat(filepath.Join(dir, "docker-compose.yml"))
		return err == nil
	}

	if hasCompose(explicit) {
		saveConfigProjectDir(explicit)
		return explicit, nil
	}
	if envDir := os.Getenv("CLASHSCOUT_DIR"); hasCompose(envDir) {
		return envDir, nil
	}
	if exePath, err := os.Executable(); err == nil {
		exeDir := filepath.Dir(exePath)
		if hasCompose(exeDir) {
			return exeDir, nil
		}
		parentDir := filepath.Dir(exeDir)
		if hasCompose(parentDir) {
			return parentDir, nil
		}
	}
	if cwd, err := os.Getwd(); err == nil && hasCompose(cwd) {
		return cwd, nil
	}
	if saved := loadConfigProjectDir(); hasCompose(saved) {
		return saved, nil
	}

	// Check common Windows & WSL UNC locations
	var candidates []string
	if home, err := os.UserHomeDir(); err == nil {
		candidates = append(candidates,
			filepath.Join(home, "projects", "clashscout"),
			filepath.Join(home, "clashscout"),
		)
	}
	for _, distro := range listWslDistros() {
		candidates = append(candidates,
			fmt.Sprintf(`\\wsl.localhost\%s\home\service\projects\clashscout`, distro),
			fmt.Sprintf(`\\wsl$\%s\home\service\projects\clashscout`, distro),
		)
	}

	for _, c := range candidates {
		if hasCompose(c) {
			saveConfigProjectDir(c)
			return c, nil
		}
	}

	// Prompt once interactively
	fmt.Println("      Could not automatically locate docker-compose.yml.")
	fmt.Print("      Enter the folder path containing docker-compose.yml: ")
	line, _ := bufio.NewReader(os.Stdin).ReadString('\n')
	entered := strings.Trim(strings.TrimSpace(line), `"`)
	if hasCompose(entered) {
		saveConfigProjectDir(entered)
		return entered, nil
	}
	return "", fmt.Errorf("docker-compose.yml not found (pass --project <path>)")
}

func listWslDistros() []string {
	if runtime.GOOS != "windows" {
		return nil
	}
	raw, err := exec.Command("wsl", "-l", "-q").Output()
	if err != nil {
		return nil
	}
	decoded := decodeUTF16OrUTF8(raw)
	var distros []string
	for _, line := range strings.Split(decoded, "\n") {
		name := strings.TrimSpace(strings.Trim(line, "\r\x00"))
		if name != "" {
			distros = append(distros, name)
		}
	}
	return distros
}

func decodeUTF16OrUTF8(b []byte) string {
	// wsl.exe outputs UTF-16LE on Windows
	if len(b) >= 2 && bytes.IndexByte(b, 0) >= 0 {
		u16 := make([]uint16, 0, len(b)/2)
		for i := 0; i+1 < len(b); i += 2 {
			v := uint16(b[i]) | uint16(b[i+1])<<8
			if v == 0xFEFF {
				continue
			}
			u16 = append(u16, v)
		}
		return string(utf16.Decode(u16))
	}
	return string(b)
}

func configFilePath() string {
	appData := os.Getenv("APPDATA")
	if appData == "" {
		home, _ := os.UserHomeDir()
		appData = filepath.Join(home, ".config")
	}
	return filepath.Join(appData, "ClashScout", "config.json")
}

func loadConfigProjectDir() string {
	b, err := os.ReadFile(configFilePath())
	if err != nil {
		return ""
	}
	var cfg launcherConfig
	if json.Unmarshal(b, &cfg) != nil {
		return ""
	}
	return cfg.ProjectDir
}

func saveConfigProjectDir(dir string) {
	p := configFilePath()
	_ = os.MkdirAll(filepath.Dir(p), 0755)
	b, _ := json.MarshalIndent(launcherConfig{ProjectDir: dir}, "", "  ")
	_ = os.WriteFile(p, b, 0644)
}

func waitForServerHealth(baseServer string, timeout time.Duration) error {
	client := &http.Client{Timeout: 2 * time.Second}
	deadline := time.Now().Add(timeout)
	for time.Now().Before(deadline) {
		resp, err := client.Get(baseServer + "/api/health")
		if err == nil {
			_ = resp.Body.Close()
			if resp.StatusCode == http.StatusOK {
				return nil
			}
		}
		time.Sleep(1 * time.Second)
	}
	return fmt.Errorf("timeout after %s", timeout.String())
}

func openBrowser(url string) {
	if runtime.GOOS == "windows" {
		_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
		return
	}
	if runtime.GOOS == "darwin" {
		_ = exec.Command("open", url).Start()
		return
	}
	_ = exec.Command("xdg-open", url).Start()
}

func findLCUCredentials(explicitPath string) (*lcuCredentials, error) {
	if explicitPath != "" {
		if creds, err := readLockfile(explicitPath); err == nil {
			return creds, nil
		}
	}

	candidates := []string{
		`C:\Riot Games\League of Legends\lockfile`,
		`D:\Riot Games\League of Legends\lockfile`,
		`E:\Riot Games\League of Legends\lockfile`,
		`F:\Riot Games\League of Legends\lockfile`,
	}
	if localAppData := os.Getenv("LOCALAPPDATA"); localAppData != "" {
		candidates = append(candidates, filepath.Join(localAppData, "Riot Games", "League of Legends", "lockfile"))
	}
	if programFiles := os.Getenv("ProgramFiles"); programFiles != "" {
		candidates = append(candidates, filepath.Join(programFiles, "Riot Games", "League of Legends", "lockfile"))
	}

	for _, p := range candidates {
		if creds, err := readLockfile(p); err == nil {
			return creds, nil
		}
	}

	if runtime.GOOS == "windows" {
		if creds, err := findCredentialsViaWMIC(); err == nil {
			return creds, nil
		}
	}

	return nil, fmt.Errorf("League Client lockfile not found")
}

func readLockfile(path string) (*lcuCredentials, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	parts := strings.Split(strings.TrimSpace(string(data)), ":")
	if len(parts) < 5 {
		return nil, fmt.Errorf("invalid lockfile format")
	}
	port, err := strconv.Atoi(parts[2])
	if err != nil || port <= 0 {
		return nil, fmt.Errorf("invalid lockfile port")
	}
	return &lcuCredentials{
		Port:  port,
		Token: parts[3],
	}, nil
}

func findCredentialsViaWMIC() (*lcuCredentials, error) {
	cmd := exec.Command("powershell", "-NoProfile", "-Command",
		`Get-CimInstance Win32_Process -Filter "name='LeagueClientUx.exe'" | Select-Object -ExpandProperty CommandLine`)
	out, err := cmd.Output()
	if err != nil {
		return nil, err
	}
	cmdLine := string(out)
	portMatch := portRegex.FindStringSubmatch(cmdLine)
	tokenMatch := tokenRegex.FindStringSubmatch(cmdLine)
	if len(portMatch) < 2 || len(tokenMatch) < 2 {
		return nil, fmt.Errorf("LeagueClientUx.exe flags not found")
	}
	port, err := strconv.Atoi(portMatch[1])
	if err != nil {
		return nil, err
	}
	return &lcuCredentials{
		Port:  port,
		Token: tokenMatch[1],
	}, nil
}

func lcuGet(client *http.Client, creds *lcuCredentials, path string, target any) (int, error) {
	url := fmt.Sprintf("https://127.0.0.1:%d%s", creds.Port, path)
	req, err := http.NewRequest(http.MethodGet, url, nil)
	if err != nil {
		return 0, err
	}
	auth := base64.StdEncoding.EncodeToString([]byte("riot:" + creds.Token))
	req.Header.Set("Authorization", "Basic "+auth)
	req.Header.Set("Accept", "application/json")

	resp, err := client.Do(req)
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return resp.StatusCode, err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return resp.StatusCode, fmt.Errorf("HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}
	if target != nil && len(body) > 0 {
		if err := json.Unmarshal(body, target); err != nil {
			return resp.StatusCode, err
		}
	}
	return resp.StatusCode, nil
}

func fetchCurrentSummoner(client *http.Client, creds *lcuCredentials) (*lcuSummoner, error) {
	var s lcuSummoner
	if _, err := lcuGet(client, creds, "/lol-summoner/v1/current-summoner", &s); err != nil {
		return nil, err
	}
	return &s, nil
}

func fetchRegion(client *http.Client, creds *lcuCredentials) string {
	var rl lcuRegionLocale
	if _, err := lcuGet(client, creds, "/riotclient/region-locale", &rl); err == nil && rl.Region != "" {
		return normalizeRegion(rl.Region)
	}
	return "euw1"
}

func normalizeRegion(raw string) string {
	r := strings.ToLower(strings.TrimSpace(raw))
	switch r {
	case "euw", "euw1":
		return "euw1"
	case "eune", "eun1":
		return "eun1"
	case "na", "na1":
		return "na1"
	case "kr":
		return "kr"
	case "tr", "tr1":
		return "tr1"
	case "br", "br1":
		return "br1"
	case "lan", "la1":
		return "la1"
	case "las", "la2":
		return "la2"
	case "oce", "oc1":
		return "oc1"
	case "jp", "jp1":
		return "jp1"
	case "ru":
		return "ru"
	default:
		return r
	}
}

func buildClashSyncPayload(client *http.Client, creds *lcuCredentials, me *lcuSummoner, region string) (*SyncPayload, bool, error) {
	var player lcuClashPlayer
	status, err := lcuGet(client, creds, "/lol-clash/v1/player", &player)
	if err != nil {
		if status == 404 {
			return nil, false, nil
		}
		return nil, false, err
	}
	if player.BracketID <= 0 {
		return nil, false, nil
	}

	var bracket lcuBracket
	if _, err := lcuGet(client, creds, fmt.Sprintf("/lol-clash/v1/bracket/%d", player.BracketID), &bracket); err != nil {
		return nil, true, fmt.Errorf("bracket fetch: %w", err)
	}

	myRosterID := player.RosterID
	if myRosterID == 0 {
		myRosterID = player.TeamID
	}

	rosterIDSet := make(map[int64]bool)
	if myRosterID > 0 {
		rosterIDSet[myRosterID] = true
	}
	for _, m := range bracket.Matches {
		if m.RosterID1 > 0 {
			rosterIDSet[m.RosterID1] = true
		}
		if m.RosterID2 > 0 {
			rosterIDSet[m.RosterID2] = true
		}
	}

	var nextOpponentID int64
	for _, m := range bracket.Matches {
		if m.WinnerID != 0 {
			continue
		}
		if m.RosterID1 == myRosterID && m.RosterID2 > 0 {
			nextOpponentID = m.RosterID2
			break
		}
		if m.RosterID2 == myRosterID && m.RosterID1 > 0 {
			nextOpponentID = m.RosterID1
			break
		}
	}

	teams := make([]SyncTeam, 0, len(rosterIDSet))
	for rID := range rosterIDSet {
		var roster lcuRoster
		if _, err := lcuGet(client, creds, fmt.Sprintf("/lol-clash/v1/roster/%d", rID), &roster); err != nil {
			continue
		}
		members := make([]SyncMember, 0, len(roster.Members))
		for _, mem := range roster.Members {
			sum := resolveMemberSummoner(client, creds, mem.PUUID, mem.SummonerID)
			gameName := ""
			tagLine := ""
			if sum != nil {
				gameName = sum.GameName
				tagLine = sum.TagLine
				if gameName == "" && sum.DisplayName != "" {
					gameName = sum.DisplayName
				}
			}
			members = append(members, SyncMember{
				GameName:   gameName,
				TagLine:    tagLine,
				Position:   normalizePosition(mem.Position),
				Role:       mem.Role,
				SummonerID: strconv.FormatInt(mem.SummonerID, 10),
			})
		}

		teams = append(teams, SyncTeam{
			TeamID:         strconv.FormatInt(roster.ID, 10),
			Name:           roster.Name,
			ShortName:      roster.ShortName,
			IconID:         roster.IconID,
			Tier:           roster.Tier,
			IsOwnTeam:      rID == myRosterID,
			IsNextOpponent: rID == nextOpponentID,
			Members:        members,
		})
	}

	matches := make([]SyncMatch, 0, len(bracket.Matches))
	for _, m := range bracket.Matches {
		winnerStr := ""
		if m.WinnerID > 0 {
			winnerStr = strconv.FormatInt(m.WinnerID, 10)
		}
		matches = append(matches, SyncMatch{
			MatchID:      strconv.FormatInt(m.ID, 10),
			Round:        m.Round,
			Team1ID:      strconv.FormatInt(m.RosterID1, 10),
			Team2ID:      strconv.FormatInt(m.RosterID2, 10),
			WinnerID:     winnerStr,
			Status:       m.Status,
			LoserBracket: m.LoserBracket,
		})
	}

	myTeamStr := ""
	if myRosterID > 0 {
		myTeamStr = strconv.FormatInt(myRosterID, 10)
	}
	nextOppStr := ""
	if nextOpponentID > 0 {
		nextOppStr = strconv.FormatInt(nextOpponentID, 10)
	}

	return &SyncPayload{
		BracketID:          strconv.FormatInt(bracket.ID, 10),
		TournamentID:       strconv.FormatInt(bracket.TournamentID, 10),
		TournamentName:     fmt.Sprintf("Clash Bracket #%d", bracket.ID),
		Region:             region,
		MyTeamID:           myTeamStr,
		NextOpponentTeamID: nextOppStr,
		CurrentSummoner:    formatRiotID(me.GameName, me.TagLine, me.DisplayName),
		Teams:              teams,
		Matches:            matches,
	}, true, nil
}

func resolveMemberSummoner(client *http.Client, creds *lcuCredentials, puuid string, summonerID int64) *lcuSummoner {
	if puuid != "" {
		var s lcuSummoner
		if _, err := lcuGet(client, creds, "/lol-summoner/v2/summoners/puuid/"+puuid, &s); err == nil {
			return &s
		}
	}
	if summonerID > 0 {
		var s lcuSummoner
		if _, err := lcuGet(client, creds, fmt.Sprintf("/lol-summoner/v1/summoners/%d", summonerID), &s); err == nil {
			return &s
		}
	}
	return nil
}

func normalizePosition(pos string) string {
	p := strings.ToUpper(strings.TrimSpace(pos))
	switch p {
	case "TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY", "FILL", "UNSELECTED":
		return p
	case "MID":
		return "MIDDLE"
	case "ADC", "BOT":
		return "BOTTOM"
	case "SUPPORT", "SUP":
		return "UTILITY"
	default:
		return "UNSELECTED"
	}
}

func formatRiotID(gameName, tagLine, displayName string) string {
	if gameName != "" && tagLine != "" {
		return gameName + "#" + tagLine
	}
	if gameName != "" {
		return gameName
	}
	return displayName
}

func hashPayload(p *SyncPayload) string {
	clone := *p
	clone.UpdatedAt = 0
	b, _ := json.Marshal(clone)
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

func postJSON(client *http.Client, url string, body any) error {
	b, err := json.Marshal(body)
	if err != nil {
		return err
	}
	req, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(b))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		msg, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(msg)))
	}
	return nil
}
