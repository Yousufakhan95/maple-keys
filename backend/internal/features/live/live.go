package live

import (
	"net/http"
	"strconv"

	livehttp "patry-hackathon/backend/internal/features/live/http"
)

type Config struct {
	StreamPort_fromEnv_feature  string
	NotesPort_fromEnv_feature   string
	WorkerToken_fromEnv_feature string
	PairingCode_fromEnv_feature string
}

func RegisterRoutes(router_fromInjection_feature *http.ServeMux, config_fromEnv_feature Config) {
	streamPort_fromConfig_feature, streamPortConfigured_fromConfig_feature := parsePort(config_fromEnv_feature.StreamPort_fromEnv_feature)
	notesPort_fromConfig_feature, notesPortConfigured_fromConfig_feature := parsePort(config_fromEnv_feature.NotesPort_fromEnv_feature)
	workerTokenConfigured_fromConfig_feature := config_fromEnv_feature.WorkerToken_fromEnv_feature != ""
	pairingCodeConfigured_fromConfig_feature := validPairingCode(config_fromEnv_feature.PairingCode_fromEnv_feature)

	if streamPortConfigured_fromConfig_feature && workerTokenConfigured_fromConfig_feature && pairingCodeConfigured_fromConfig_feature {
		router_fromInjection_feature.Handle("GET /api/live", livehttp.NewWebSocketHandler(streamPort_fromConfig_feature, config_fromEnv_feature.WorkerToken_fromEnv_feature, config_fromEnv_feature.PairingCode_fromEnv_feature))
	}
	if notesPortConfigured_fromConfig_feature && pairingCodeConfigured_fromConfig_feature {
		router_fromInjection_feature.Handle("POST /api/live/listen", livehttp.NewListenHandler(notesPort_fromConfig_feature, config_fromEnv_feature.PairingCode_fromEnv_feature))
	}
}

func parsePort(port_fromEnv_feature string) (string, bool) {
	portNumber_fromEnv_feature, err_fromParse_feature := strconv.Atoi(port_fromEnv_feature)
	if err_fromParse_feature != nil || portNumber_fromEnv_feature < 1 || portNumber_fromEnv_feature > 65535 {
		return "", false
	}
	return strconv.Itoa(portNumber_fromEnv_feature), true
}

func validPairingCode(code_fromEnv_feature string) bool {
	if code_fromEnv_feature == "" {
		return false
	}
	for _, character_fromCode_feature := range code_fromEnv_feature {
		if (character_fromCode_feature < 'a' || character_fromCode_feature > 'z') && (character_fromCode_feature < 'A' || character_fromCode_feature > 'Z') && (character_fromCode_feature < '0' || character_fromCode_feature > '9') {
			return false
		}
	}
	return true
}
