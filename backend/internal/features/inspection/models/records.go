package models

import "encoding/json"

type Key struct {
	Document_fromRoute_model    string
	Property_fromRoute_model    string
	Unit_fromRoute_model        string
	Tenancy_fromRoute_model     string
	Visit_fromRoute_model       string
	Item_fromRoute_model        int
	Note_fromRoute_model        string
	Photo_fromRoute_model       string
	Recording_fromRoute_model   string
	Observation_fromRoute_model string
}

type Directory struct {
	Properties_fromFile_model map[string]Property `json:"properties"`
}

type Property struct {
	ID_fromFile_model    string          `json:"id"`
	Name_fromFile_model  string          `json:"name"`
	Units_fromFile_model map[string]Unit `json:"units"`
}

type Unit struct {
	Number_fromFile_model    string  `json:"unitNumber"`
	Occupancy_fromFile_model string  `json:"occupancy"`
	Status_fromFile_model    string  `json:"inspectionStatus"`
	Outgoing_fromFile_model  *string `json:"outgoingTenancyId"`
	Incoming_fromFile_model  *string `json:"incomingTenancyId"`
}

type History struct {
	Unit_fromDirectory_model
	Tenancies_fromFiles_model []Tenancy `json:"tenancies"`
}

type Tenancy struct {
	ID_fromFile_model       string  `json:"id"`
	Property_fromFile_model string  `json:"propertyId"`
	Unit_fromFile_model     string  `json:"unitNumber"`
	MoveIn_fromFile_model   string  `json:"moveInDate"`
	MoveOut_fromFile_model  *string `json:"moveOutDate"`
}

type Inspection struct {
	ID_fromFile_model      string `json:"id"`
	Tenancy_fromFile_model string `json:"tenancyId"`
	Type_fromFile_model    string `json:"type"`
	Date_fromFile_model    string `json:"date"`
	Status_fromFile_model  string `json:"status,omitempty"`
	Items_fromFile_model   []Item `json:"items"`
}

type Item struct {
	ID_fromFile_model        int      `json:"id"`
	Room_fromFile_model      string   `json:"room"`
	Name_fromFile_model      string   `json:"name"`
	Age_fromFile_model       string   `json:"ageAtMoveIn,omitempty"`
	Rating_fromFile_model    *int     `json:"rating"`
	Unchecked_fromFile_model *string  `json:"uncheckedReason,omitempty"`
	Notes_fromFile_model     []string `json:"noteIds"`
	Photos_fromFile_model    []string `json:"photoIds"`
}

type Confirmation struct {
	Revision_fromBody_model string `json:"revision"`
	Baseline_fromBody_model string `json:"baselineRevision,omitempty"`
}

type View struct {
	Revision_fromView_model string `json:"revision,omitempty"`
	Inspection_fromFile_model
	Notes_fromFiles_model      []Note      `json:"notes"`
	Photos_fromFiles_model     []Media     `json:"photos"`
	Recordings_fromFiles_model []Recording `json:"recordings"`
}

type Notes struct {
	Notes_fromFile_model []Note `json:"notes"`
}

type Note struct {
	ID_fromFile_model        string `json:"id"`
	ClientID_fromFile_model  string `json:"clientId,omitempty"`
	Item_fromFile_model      int    `json:"itemId,omitempty"`
	Source_fromFile_model    string `json:"source"`
	Content_fromFile_model   string `json:"content"`
	Recording_fromFile_model string `json:"recordingId,omitempty"`
	Time_fromFile_model      *int   `json:"timeMs,omitempty"`
}

type Media struct {
	ID_fromFile_model       string         `json:"id"`
	Item_fromFile_model     int            `json:"itemId,omitempty"`
	URL_forClient_model     string         `json:"url"`
	Type_fromFile_model     string         `json:"contentType"`
	Metadata_fromFile_model *MediaMetadata `json:"metadata,omitempty"`
}

type MediaMetadata struct {
	ClientID_fromMultipart_model  string          `json:"clientId"`
	Created_fromMultipart_model   string          `json:"created"`
	Source_fromMultipart_model    string          `json:"source,omitempty"`
	Captured_fromMultipart_model  json.RawMessage `json:"captured,omitempty"`
	SessionID_fromMultipart_model string          `json:"sessionId,omitempty"`
	Duration_fromMultipart_model  *int            `json:"durationMs,omitempty"`
	Audio_fromMultipart_model     *bool           `json:"audio,omitempty"`
	Video_fromMultipart_model     *bool           `json:"video,omitempty"`
	Bookmarks_fromMultipart_model []Bookmark      `json:"bookmarks,omitempty"`
}

type Bookmark struct {
	Item_fromMultipart_model int  `json:"itemId"`
	Time_fromMultipart_model *int `json:"timeMs"`
}

type StoredMetadata struct {
	Metadata_fromFile_model MediaMetadata `json:"metadata"`
	Item_fromFile_model     int           `json:"itemId,omitempty"`
	Digest_fromFile_model   string        `json:"digest"`
}

type Recording struct {
	Media_fromFile_model
	Transcript_fromFile_model   []Entry `json:"transcript"`
	Observations_fromFile_model []Entry `json:"observations"`
}

type Entry struct {
	ID_fromFile_model         string                    `json:"id"`
	ClientID_fromFile_model   string                    `json:"clientId,omitempty"`
	Time_fromFile_model       *int                      `json:"timeMs,omitempty"`
	Item_fromFile_model       int                       `json:"itemId,omitempty"`
	Source_fromFile_model     string                    `json:"source,omitempty"`
	Content_fromFile_model    string                    `json:"content"`
	Suggestion_fromFile_model *ClassificationSuggestion `json:"suggestion,omitempty"`
	Decision_fromFile_model   ObservationDecision       `json:"decision,omitempty"`
	NoteID_fromFile_model     string                    `json:"noteId,omitempty"`
}

type EntryInput struct {
	ClientID_fromBody_model   string                    `json:"clientId,omitempty"`
	Time_fromBody_model       *int                      `json:"timeMs,omitempty"`
	Item_fromBody_model       int                       `json:"itemId,omitempty"`
	Source_fromBody_model     string                    `json:"source,omitempty"`
	Content_fromBody_model    string                    `json:"content"`
	Suggestion_fromBody_model *ClassificationSuggestion `json:"suggestion,omitempty"`
}

type ClassificationSuggestion struct {
	Rating_fromAgent_model int    `json:"rating"`
	Label_fromAgent_model  string `json:"label"`
	Reason_fromAgent_model string `json:"reason"`
}

type ObservationReview struct {
	Decision_fromBody_model ObservationDecision `json:"decision"`
}

type ObservationDecision string

const (
	Accepted_fromReview_model  ObservationDecision = "accepted"
	Dismissed_fromReview_model ObservationDecision = "dismissed"
)

type File struct {
	Type_fromHeader_model        string
	Bytes_fromBody_model         []byte
	Metadata_fromMultipart_model *MediaMetadata
}

type Start struct {
	Date_fromBody_model string `json:"date"`
}

type Occupancy struct {
	Occupancy_fromBody_model string `json:"occupancy"`
}

type Rating struct {
	Rating_fromBody_model    json.RawMessage `json:"rating"`
	Unchecked_fromBody_model json.RawMessage `json:"uncheckedReason"`
}

type Content struct {
	Content_fromBody_model string `json:"content"`
}

type Empty struct{}

type Problem string

func (problem_fromData_model Problem) Error() string { return string(problem_fromData_model) }

const (
	Invalid_fromInput_model  Problem = "invalid request"
	Missing_fromLookup_model Problem = "not found"
	Conflict_fromState_model Problem = "conflict"
)

func ValidID(id_fromRoute_model string) bool {
	if len(id_fromRoute_model) == 0 || len(id_fromRoute_model) > 100 {
		return false
	}
	for _, char_fromID_model := range id_fromRoute_model {
		valid_fromCode_model := char_fromID_model >= 'A' && char_fromID_model <= 'Z' || char_fromID_model >= 'a' && char_fromID_model <= 'z' || char_fromID_model >= '0' && char_fromID_model <= '9' || char_fromID_model == '-' || char_fromID_model == '_'
		if !valid_fromCode_model {
			return false
		}
	}
	return true
}

type Document map[string]json.RawMessage

type ComparisonItem struct {
	Item_fromDocument_model int `json:"itemId"`
}

type ReviewDecision struct {
	Item_fromDocument_model      int    `json:"itemId"`
	Decision_fromDocument_model  string `json:"decision"`
	Label_fromDocument_model     string `json:"label"`
	Rating_fromDocument_model    int    `json:"rating"`
	Original_fromDocument_model  int    `json:"original"`
	Confirmed_fromDocument_model bool   `json:"confirmed"`
}

type Unit_fromDirectory_model = Unit

type Inspection_fromFile_model = Inspection

type Media_fromFile_model = Media
