package data

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"slices"
	"strings"

	"patry-hackathon/backend/internal/features/inspection/models"
)

func GetInspection(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, _ models.Empty) (models.View, error) {
	inspection_fromFile_data, err_fromVisit_data := readInspection(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromVisit_data != nil {
		return models.View{}, err_fromVisit_data
	}
	notes_fromFile_data, err_fromNotes_data := readNotes(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromNotes_data != nil {
		return models.View{}, err_fromNotes_data
	}
	photos_fromFiles_data, recordings_fromFiles_data, err_fromMedia_data := loadMedia(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, inspection_fromFile_data)
	if err_fromMedia_data != nil {
		return models.View{}, err_fromMedia_data
	}
	view_fromFiles_data := models.View{Inspection_fromFile_model: inspection_fromFile_data, Notes_fromFiles_model: notes_fromFile_data.Notes_fromFile_model, Photos_fromFiles_model: photos_fromFiles_data, Recordings_fromFiles_model: recordings_fromFiles_data}
	revision_fromView_data, err_fromRevision_data := reportRevision(view_fromFiles_data)
	view_fromFiles_data.Revision_fromView_model = revision_fromView_data
	return view_fromFiles_data, err_fromRevision_data
}

func reportRevision(view_fromFiles_data models.View) (string, error) {
	view_fromFiles_data.Status_fromFile_model = ""
	view_fromFiles_data.Recordings_fromFiles_model = nil
	content_fromView_data, err_fromEncode_data := json.Marshal(view_fromFiles_data)
	if err_fromEncode_data != nil {
		return "", err_fromEncode_data
	}
	digest_fromContent_data := sha256.Sum256(content_fromView_data)
	return hex.EncodeToString(digest_fromContent_data[:]), nil
}

func readDraft(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key) (models.Inspection, error) {
	inspection_fromFile_data, err_fromRead_data := readInspection(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromRead_data != nil {
		return models.Inspection{}, err_fromRead_data
	}
	if inspection_fromFile_data.Status_fromFile_model != "draft" {
		return models.Inspection{}, models.Conflict_fromState_model
	}
	return inspection_fromFile_data, nil
}

func SetRating(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromBody_data models.Rating) (models.Item, error) {
	var rating_fromBody_data *int
	if err_fromJSON_data := json.Unmarshal(input_fromBody_data.Rating_fromBody_model, &rating_fromBody_data); err_fromJSON_data != nil || rating_fromBody_data != nil && (*rating_fromBody_data < 1 || *rating_fromBody_data > 5) {
		return models.Item{}, models.Invalid_fromInput_model
	}
	var unchecked_fromBody_data *string
	if len(input_fromBody_data.Unchecked_fromBody_model) > 0 {
		if err_fromJSON_data := json.Unmarshal(input_fromBody_data.Unchecked_fromBody_model, &unchecked_fromBody_data); err_fromJSON_data != nil {
			return models.Item{}, models.Invalid_fromInput_model
		}
	}
	if rating_fromBody_data != nil && unchecked_fromBody_data != nil {
		return models.Item{}, models.Invalid_fromInput_model
	}
	inspection_fromFile_data, err_fromVisit_data := readDraft(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromVisit_data != nil {
		return models.Item{}, err_fromVisit_data
	}
	index_fromItem_data, err_fromItem_data := itemIndex(inspection_fromFile_data, key_fromRoute_data.Item_fromRoute_model)
	if err_fromItem_data != nil {
		return models.Item{}, err_fromItem_data
	}
	item_fromVisit_data := &inspection_fromFile_data.Items_fromFile_model[index_fromItem_data]
	item_fromVisit_data.Rating_fromFile_model = rating_fromBody_data
	item_fromVisit_data.Unchecked_fromFile_model = unchecked_fromBody_data
	return *item_fromVisit_data, writeJSON(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/inspection.json", inspection_fromFile_data)
}

func readNotes(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key) (models.Notes, error) {
	notes_fromFile_data, err_fromRead_data := readJSON[models.Notes](ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/notes.json")
	if errors.Is(err_fromRead_data, models.Missing_fromLookup_model) {
		return models.Notes{Notes_fromFile_model: []models.Note{}}, nil
	}
	return notes_fromFile_data, err_fromRead_data
}

func AddNote(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, note_fromBody_data models.Note) (models.Note, error) {
	if note_fromBody_data.ID_fromFile_model != "" || note_fromBody_data.ClientID_fromFile_model != "" && !models.ValidID(note_fromBody_data.ClientID_fromFile_model) || strings.TrimSpace(note_fromBody_data.Content_fromFile_model) == "" || note_fromBody_data.Item_fromFile_model < 0 || note_fromBody_data.Time_fromFile_model != nil && *note_fromBody_data.Time_fromFile_model < 0 {
		return models.Note{}, models.Invalid_fromInput_model
	}
	inspection_fromFile_data, err_fromVisit_data := readInspection(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromVisit_data != nil {
		return models.Note{}, err_fromVisit_data
	}
	if strings.TrimSpace(note_fromBody_data.Source_fromFile_model) == "" {
		note_fromBody_data.Source_fromFile_model = "manager"
	}
	if note_fromBody_data.ClientID_fromFile_model != "" {
		notes_fromFile_data, err_fromNotes_data := readNotes(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
		if err_fromNotes_data != nil {
			return models.Note{}, err_fromNotes_data
		}
		for _, note_fromList_data := range notes_fromFile_data.Notes_fromFile_model {
			if note_fromList_data.ClientID_fromFile_model != note_fromBody_data.ClientID_fromFile_model {
				continue
			}
			if sameNotePayload(note_fromList_data, note_fromBody_data) {
				return note_fromList_data, nil
			}
			return models.Note{}, models.Conflict_fromState_model
		}
	}
	if inspection_fromFile_data.Status_fromFile_model != "draft" {
		return models.Note{}, models.Conflict_fromState_model
	}
	if id_fromNote_data := note_fromBody_data.Recording_fromFile_model; id_fromNote_data != "" {
		if !models.ValidID(id_fromNote_data) {
			return models.Note{}, models.Invalid_fromInput_model
		}
		key_fromRoute_data.Recording_fromRoute_model = id_fromNote_data
		if err_fromRecording_data := recordingExists(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromRecording_data != nil {
			return models.Note{}, err_fromRecording_data
		}
	}
	note_fromBody_data.ID_fromFile_model = newID()
	if id_fromNote_data := note_fromBody_data.Item_fromFile_model; id_fromNote_data != 0 {
		index_fromItem_data, err_fromItem_data := itemIndex(inspection_fromFile_data, id_fromNote_data)
		if err_fromItem_data != nil {
			return models.Note{}, err_fromItem_data
		}
		item_fromVisit_data := &inspection_fromFile_data.Items_fromFile_model[index_fromItem_data]
		item_fromVisit_data.Notes_fromFile_model = append(item_fromVisit_data.Notes_fromFile_model, note_fromBody_data.ID_fromFile_model)
		if err_fromWrite_data := writeJSON(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/inspection.json", inspection_fromFile_data); err_fromWrite_data != nil {
			return models.Note{}, err_fromWrite_data
		}
	}
	notes_fromFile_data, err_fromNotes_data := readNotes(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromNotes_data != nil {
		return models.Note{}, err_fromNotes_data
	}
	notes_fromFile_data.Notes_fromFile_model = append(notes_fromFile_data.Notes_fromFile_model, note_fromBody_data)
	return note_fromBody_data, writeJSON(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/notes.json", notes_fromFile_data)
}

func sameNotePayload(saved_fromFile_data models.Note, incoming_fromBody_data models.Note) bool {
	if saved_fromFile_data.Item_fromFile_model != incoming_fromBody_data.Item_fromFile_model || saved_fromFile_data.Source_fromFile_model != incoming_fromBody_data.Source_fromFile_model || saved_fromFile_data.Content_fromFile_model != incoming_fromBody_data.Content_fromFile_model || saved_fromFile_data.Recording_fromFile_model != incoming_fromBody_data.Recording_fromFile_model {
		return false
	}
	if saved_fromFile_data.Time_fromFile_model == nil || incoming_fromBody_data.Time_fromFile_model == nil {
		return saved_fromFile_data.Time_fromFile_model == nil && incoming_fromBody_data.Time_fromFile_model == nil
	}
	return *saved_fromFile_data.Time_fromFile_model == *incoming_fromBody_data.Time_fromFile_model
}

func EditNote(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromRequest_data models.Content) (models.Note, error) {
	if strings.TrimSpace(input_fromRequest_data.Content_fromBody_model) == "" {
		return models.Note{}, models.Invalid_fromInput_model
	}
	return changeNote(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, &input_fromRequest_data.Content_fromBody_model)
}

func DeleteNote(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, _ models.Empty) (models.Empty, error) {
	_, err_fromChange_data := changeNote(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, nil)
	return models.Empty{}, err_fromChange_data
}

func changeNote(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, content_fromEdit_data *string) (models.Note, error) {
	inspection_fromFile_data, err_fromVisit_data := readDraft(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromVisit_data != nil {
		return models.Note{}, err_fromVisit_data
	}
	notes_fromFile_data, err_fromNotes_data := readNotes(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromNotes_data != nil {
		return models.Note{}, err_fromNotes_data
	}
	notes_fromVisit_data := notes_fromFile_data.Notes_fromFile_model
	index_fromNotes_data := slices.IndexFunc(notes_fromVisit_data, func(note_fromList_data models.Note) bool {
		return note_fromList_data.ID_fromFile_model == key_fromRoute_data.Note_fromRoute_model
	})
	if index_fromNotes_data < 0 {
		return models.Note{}, models.Missing_fromLookup_model
	}
	path_forNotes_data := visitPath(key_fromRoute_data) + "/notes.json"
	if content_fromEdit_data != nil {
		notes_fromVisit_data[index_fromNotes_data].Content_fromFile_model = *content_fromEdit_data
		return notes_fromVisit_data[index_fromNotes_data], writeJSON(ctx_fromRequest_data, tx_fromStore_data, path_forNotes_data, notes_fromFile_data)
	}
	if id_fromNote_data := notes_fromVisit_data[index_fromNotes_data].Item_fromFile_model; id_fromNote_data != 0 {
		index_fromItem_data, err_fromItem_data := itemIndex(inspection_fromFile_data, id_fromNote_data)
		if err_fromItem_data != nil {
			return models.Note{}, err_fromItem_data
		}
		item_fromVisit_data := &inspection_fromFile_data.Items_fromFile_model[index_fromItem_data]
		item_fromVisit_data.Notes_fromFile_model = slices.DeleteFunc(item_fromVisit_data.Notes_fromFile_model, func(id_fromList_data string) bool { return id_fromList_data == key_fromRoute_data.Note_fromRoute_model })
		if err_fromWrite_data := writeJSON(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/inspection.json", inspection_fromFile_data); err_fromWrite_data != nil {
			return models.Note{}, err_fromWrite_data
		}
	}
	if len(notes_fromVisit_data) == 1 {
		return models.Note{}, removePath(ctx_fromRequest_data, tx_fromStore_data, path_forNotes_data)
	}
	notes_fromFile_data.Notes_fromFile_model = slices.Delete(notes_fromVisit_data, index_fromNotes_data, index_fromNotes_data+1)
	return models.Note{}, writeJSON(ctx_fromRequest_data, tx_fromStore_data, path_forNotes_data, notes_fromFile_data)
}
