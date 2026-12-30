package data

import (
	"context"
	"errors"
	"path"
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"

	"patry-hackathon/backend/internal/features/inspection/models"
)

func recordingPath(key_fromRoute_data models.Key) string {
	return visitPath(key_fromRoute_data) + "/recordings/" + key_fromRoute_data.Recording_fromRoute_model
}

func recordingReference(key_fromRoute_data models.Key, mime_fromFile_data string, metadata_fromFile_data *models.MediaMetadata) models.Media {
	return models.Media{
		ID_fromFile_model:       key_fromRoute_data.Recording_fromRoute_model,
		Type_fromFile_model:     mime_fromFile_data,
		URL_forClient_model:     "/api/" + recordingPath(key_fromRoute_data),
		Metadata_fromFile_model: metadata_fromFile_data,
	}
}

func recordingMetadataPath(key_fromRoute_data models.Key) string {
	return path.Join(recordingPath(key_fromRoute_data), "metadata.json")
}

func readRecording(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key) (string, int, error) {
	if !models.ValidID(key_fromRoute_data.Recording_fromRoute_model) {
		return "", 0, models.Invalid_fromInput_model
	}
	files_fromDisk_data, err_fromList_data := listFiles(ctx_fromRequest_data, tx_fromStore_data, recordingPath(key_fromRoute_data))
	if err_fromList_data != nil {
		return "", 0, err_fromList_data
	}
	formats_fromMedia_data := mediaFormats()
	for _, file_fromDisk_data := range files_fromDisk_data {
		for mime_fromMap_data, suffix_fromMap_data := range formats_fromMedia_data {
			if !strings.HasPrefix(mime_fromMap_data, "image/") && file_fromDisk_data == "original"+suffix_fromMap_data {
				fileCount_fromDisk_data := len(files_fromDisk_data)
				if slices.Contains(files_fromDisk_data, "metadata.json") {
					fileCount_fromDisk_data--
				}
				return mime_fromMap_data, fileCount_fromDisk_data, nil
			}
		}
	}
	return "", 0, models.Missing_fromLookup_model
}

func recordingExists(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key) error {
	_, _, err_fromType_data := readRecording(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	return err_fromType_data
}

func findRecordingByClientID(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, metadata_fromBody_data *models.MediaMetadata, bytes_fromBody_data []byte) (models.Media, bool, error) {
	if metadata_fromBody_data == nil {
		return models.Media{}, false, nil
	}
	ids_fromDisk_data, err_fromList_data := listFiles(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/recordings")
	if err_fromList_data != nil {
		return models.Media{}, false, err_fromList_data
	}
	for _, id_fromDisk_data := range ids_fromDisk_data {
		if !models.ValidID(id_fromDisk_data) {
			continue
		}
		key_fromRoute_data.Recording_fromRoute_model = id_fromDisk_data
		stored_fromFile_data, err_fromMetadata_data := readStoredMetadata(ctx_fromRequest_data, tx_fromStore_data, recordingMetadataPath(key_fromRoute_data))
		if err_fromMetadata_data != nil {
			return models.Media{}, false, err_fromMetadata_data
		}
		if stored_fromFile_data == nil || stored_fromFile_data.Metadata_fromFile_model.ClientID_fromMultipart_model != metadata_fromBody_data.ClientID_fromMultipart_model {
			continue
		}
		mime_fromFile_data, _, err_fromRecording_data := readRecording(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
		if err_fromRecording_data != nil {
			return models.Media{}, false, err_fromRecording_data
		}
		path_fromFile_data := recordingPath(key_fromRoute_data) + "/original" + mediaFormats()[mime_fromFile_data]
		bytes_fromFile_data, err_fromFile_data := readFile(ctx_fromRequest_data, tx_fromStore_data, path_fromFile_data)
		if err_fromFile_data != nil {
			return models.Media{}, false, err_fromFile_data
		}
		if stored_fromFile_data.Digest_fromFile_model != digestMedia(bytes_fromBody_data) || stored_fromFile_data.Digest_fromFile_model != digestMedia(bytes_fromFile_data) || !sameMediaMetadata(stored_fromFile_data.Metadata_fromFile_model, *metadata_fromBody_data) {
			return models.Media{}, false, models.Conflict_fromState_model
		}
		return recordingReference(key_fromRoute_data, mime_fromFile_data, &stored_fromFile_data.Metadata_fromFile_model), true, nil
	}
	return models.Media{}, false, nil
}

func readEntries(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, path_fromRecording_data string) ([]models.Entry, error) {
	entries_fromDisk_data, err_fromRead_data := readJSON[[]models.Entry](ctx_fromRequest_data, tx_fromStore_data, path_fromRecording_data)
	if errors.Is(err_fromRead_data, models.Missing_fromLookup_model) {
		return []models.Entry{}, nil
	}
	if err_fromRead_data != nil {
		return nil, err_fromRead_data
	}
	for index_fromEntries_data := range entries_fromDisk_data {
		if entries_fromDisk_data[index_fromEntries_data].ID_fromFile_model == "" {
			entries_fromDisk_data[index_fromEntries_data].ID_fromFile_model = "legacy-" + strconv.Itoa(index_fromEntries_data+1)
		}
	}
	return entries_fromDisk_data, nil
}

func loadMedia(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, inspection_fromFile_data models.Inspection) ([]models.Media, []models.Recording, error) {
	formats_fromDisk_data, err_fromPhotos_data := photoFormats(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromPhotos_data != nil {
		return nil, nil, err_fromPhotos_data
	}
	photos_forClient_data := []models.Media{}
	for _, item_fromFile_data := range inspection_fromFile_data.Items_fromFile_model {
		key_fromRoute_data.Item_fromRoute_model = item_fromFile_data.ID_fromFile_model
		photos_fromItem_data, err_fromPhotos_data := itemPhotos(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, item_fromFile_data.Photos_fromFile_model, formats_fromDisk_data)
		if err_fromPhotos_data != nil {
			return nil, nil, err_fromPhotos_data
		}
		photos_forClient_data = append(photos_forClient_data, photos_fromItem_data...)
	}
	ids_fromDisk_data, err_fromList_data := listFiles(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/recordings")
	if err_fromList_data != nil {
		return nil, nil, err_fromList_data
	}
	recordings_forClient_data := make([]models.Recording, 0, len(ids_fromDisk_data))
	for _, id_fromDisk_data := range ids_fromDisk_data {
		key_fromRoute_data.Recording_fromRoute_model = id_fromDisk_data
		mime_fromFile_data, _, err_fromType_data := readRecording(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
		if err_fromType_data != nil {
			return nil, nil, err_fromType_data
		}
		base_fromKey_data := recordingPath(key_fromRoute_data)
		transcript_fromFile_data, err_fromTranscript_data := readEntries(ctx_fromRequest_data, tx_fromStore_data, base_fromKey_data+"/transcript.json")
		if err_fromTranscript_data != nil {
			return nil, nil, err_fromTranscript_data
		}
		observations_fromFile_data, err_fromObservations_data := readEntries(ctx_fromRequest_data, tx_fromStore_data, base_fromKey_data+"/observations.json")
		if err_fromObservations_data != nil {
			return nil, nil, err_fromObservations_data
		}
		metadata_fromFile_data, err_fromMetadata_data := readStoredMetadata(ctx_fromRequest_data, tx_fromStore_data, recordingMetadataPath(key_fromRoute_data))
		if err_fromMetadata_data != nil {
			return nil, nil, err_fromMetadata_data
		}
		var metadata_forClient_data *models.MediaMetadata
		if metadata_fromFile_data != nil {
			metadata_forClient_data = &metadata_fromFile_data.Metadata_fromFile_model
		}
		recordings_forClient_data = append(recordings_forClient_data, models.Recording{
			Media_fromFile_model:        recordingReference(key_fromRoute_data, mime_fromFile_data, metadata_forClient_data),
			Transcript_fromFile_model:   transcript_fromFile_data,
			Observations_fromFile_model: observations_fromFile_data,
		})
	}
	return photos_forClient_data, recordings_forClient_data, nil
}

func AddRecording(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromRequest_data models.File) (models.Media, error) {
	inspection_fromFile_data, err_fromVisit_data := readInspection(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromVisit_data != nil {
		return models.Media{}, err_fromVisit_data
	}
	media_fromExisting_data, found_fromExisting_data, err_fromExisting_data := findRecordingByClientID(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, input_fromRequest_data.Metadata_fromMultipart_model, input_fromRequest_data.Bytes_fromBody_model)
	if err_fromExisting_data != nil || found_fromExisting_data {
		return media_fromExisting_data, err_fromExisting_data
	}
	if inspection_fromFile_data.Status_fromFile_model != "draft" {
		return models.Media{}, models.Conflict_fromState_model
	}
	if input_fromRequest_data.Metadata_fromMultipart_model != nil {
		for _, bookmark_fromList_data := range input_fromRequest_data.Metadata_fromMultipart_model.Bookmarks_fromMultipart_model {
			if _, err_fromItem_data := itemIndex(inspection_fromFile_data, bookmark_fromList_data.Item_fromMultipart_model); err_fromItem_data != nil {
				return models.Media{}, models.Invalid_fromInput_model
			}
		}
	}
	key_fromRoute_data.Recording_fromRoute_model = newID()
	path_fromKey_data := recordingPath(key_fromRoute_data) + "/original" + mediaFormats()[input_fromRequest_data.Type_fromHeader_model]
	media_forClient_data := recordingReference(key_fromRoute_data, input_fromRequest_data.Type_fromHeader_model, input_fromRequest_data.Metadata_fromMultipart_model)
	if err_fromWrite_data := writeFile(ctx_fromRequest_data, tx_fromStore_data, path_fromKey_data, input_fromRequest_data.Bytes_fromBody_model); err_fromWrite_data != nil {
		return models.Media{}, err_fromWrite_data
	}
	if input_fromRequest_data.Metadata_fromMultipart_model != nil {
		stored_forRecording_data := models.StoredMetadata{Metadata_fromFile_model: *input_fromRequest_data.Metadata_fromMultipart_model, Digest_fromFile_model: digestMedia(input_fromRequest_data.Bytes_fromBody_model)}
		if err_fromWrite_data := writeJSON(ctx_fromRequest_data, tx_fromStore_data, recordingMetadataPath(key_fromRoute_data), stored_forRecording_data); err_fromWrite_data != nil {
			return models.Media{}, err_fromWrite_data
		}
	}
	return media_forClient_data, nil
}

func GetRecording(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, _ models.Empty) (models.File, error) {
	if _, err_fromRead_data := readInspection(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromRead_data != nil {
		return models.File{}, err_fromRead_data
	}
	mime_fromFile_data, _, err_fromType_data := readRecording(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromType_data != nil {
		return models.File{}, err_fromType_data
	}
	path_fromKey_data := recordingPath(key_fromRoute_data) + "/original" + mediaFormats()[mime_fromFile_data]
	bytes_fromFile_data, err_fromFile_data := readFile(ctx_fromRequest_data, tx_fromStore_data, path_fromKey_data)
	return models.File{Type_fromHeader_model: mime_fromFile_data, Bytes_fromBody_model: bytes_fromFile_data}, err_fromFile_data
}

func DeleteRecording(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, _ models.Empty) (models.Empty, error) {
	if _, err_fromDraft_data := readDraft(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromDraft_data != nil {
		return models.Empty{}, err_fromDraft_data
	}
	notes_fromFile_data, err_fromNotes_data := readNotes(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromNotes_data != nil {
		return models.Empty{}, err_fromNotes_data
	}
	for _, note_fromFile_data := range notes_fromFile_data.Notes_fromFile_model {
		if note_fromFile_data.Recording_fromFile_model == key_fromRoute_data.Recording_fromRoute_model {
			return models.Empty{}, models.Conflict_fromState_model
		}
	}
	_, fileCount_fromDisk_data, err_fromRead_data := readRecording(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromRead_data != nil {
		return models.Empty{}, err_fromRead_data
	}
	if fileCount_fromDisk_data != 1 {
		return models.Empty{}, models.Conflict_fromState_model
	}
	return models.Empty{}, removePath(ctx_fromRequest_data, tx_fromStore_data, recordingPath(key_fromRoute_data))
}

func AppendTranscript(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromRequest_data models.EntryInput) (models.Entry, error) {
	if input_fromRequest_data.Time_fromBody_model == nil || input_fromRequest_data.Suggestion_fromBody_model != nil {
		return models.Entry{}, models.Invalid_fromInput_model
	}
	return appendEntry(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, input_fromRequest_data, "transcript.json")
}

func AppendObservation(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromRequest_data models.EntryInput) (models.Entry, error) {
	if suggestion_fromBody_data := input_fromRequest_data.Suggestion_fromBody_model; suggestion_fromBody_data != nil {
		if input_fromRequest_data.Item_fromBody_model <= 0 || suggestion_fromBody_data.Rating_fromAgent_model < 1 || suggestion_fromBody_data.Rating_fromAgent_model > 5 || strings.TrimSpace(suggestion_fromBody_data.Reason_fromAgent_model) == "" || utf8.RuneCountInString(suggestion_fromBody_data.Reason_fromAgent_model) > 400 {
			return models.Entry{}, models.Invalid_fromInput_model
		}
		switch suggestion_fromBody_data.Label_fromAgent_model {
		case "Normal wear", "Damage", "Maintenance":
		default:
			return models.Entry{}, models.Invalid_fromInput_model
		}
	}
	if strings.TrimSpace(input_fromRequest_data.Source_fromBody_model) == "" {
		input_fromRequest_data.Source_fromBody_model = "agent"
	}
	return appendEntry(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, input_fromRequest_data, "observations.json")
}

func appendEntry(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromRequest_data models.EntryInput, file_fromOperation_data string) (models.Entry, error) {
	time_fromEntry_data := input_fromRequest_data.Time_fromBody_model
	if strings.TrimSpace(input_fromRequest_data.Content_fromBody_model) == "" || input_fromRequest_data.Item_fromBody_model < 0 || time_fromEntry_data != nil && *time_fromEntry_data < 0 || input_fromRequest_data.ClientID_fromBody_model != "" && !models.ValidID(input_fromRequest_data.ClientID_fromBody_model) {
		return models.Entry{}, models.Invalid_fromInput_model
	}
	inspection_fromFile_data, err_fromDraft_data := readDraft(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromDraft_data != nil {
		return models.Entry{}, err_fromDraft_data
	}
	if err_fromRecording_data := recordingExists(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromRecording_data != nil {
		return models.Entry{}, err_fromRecording_data
	}
	path_fromKey_data := recordingPath(key_fromRoute_data) + "/" + file_fromOperation_data
	entries_fromDisk_data, err_fromRead_data := readEntries(ctx_fromRequest_data, tx_fromStore_data, path_fromKey_data)
	if err_fromRead_data != nil {
		return models.Entry{}, err_fromRead_data
	}
	for _, entry_fromList_data := range entries_fromDisk_data {
		if input_fromRequest_data.ClientID_fromBody_model != "" {
			if entry_fromList_data.ClientID_fromFile_model != input_fromRequest_data.ClientID_fromBody_model {
				continue
			}
			if sameEntryPayload(entry_fromList_data, input_fromRequest_data) {
				return entry_fromList_data, nil
			}
			return models.Entry{}, models.Conflict_fromState_model
		}
		if entry_fromList_data.ClientID_fromFile_model == "" && sameEntryPayload(entry_fromList_data, input_fromRequest_data) {
			return entry_fromList_data, nil
		}
	}
	if inspection_fromFile_data.Status_fromFile_model != "draft" {
		return models.Entry{}, models.Conflict_fromState_model
	}
	if input_fromRequest_data.Item_fromBody_model != 0 {
		if _, err_fromItem_data := itemIndex(inspection_fromFile_data, input_fromRequest_data.Item_fromBody_model); err_fromItem_data != nil {
			return models.Entry{}, err_fromItem_data
		}
	}
	entry_forRecording_data := models.Entry{
		ID_fromFile_model:         newID(),
		ClientID_fromFile_model:   input_fromRequest_data.ClientID_fromBody_model,
		Time_fromFile_model:       input_fromRequest_data.Time_fromBody_model,
		Item_fromFile_model:       input_fromRequest_data.Item_fromBody_model,
		Source_fromFile_model:     input_fromRequest_data.Source_fromBody_model,
		Content_fromFile_model:    input_fromRequest_data.Content_fromBody_model,
		Suggestion_fromFile_model: input_fromRequest_data.Suggestion_fromBody_model,
	}
	entries_fromDisk_data = append(entries_fromDisk_data, entry_forRecording_data)
	return entry_forRecording_data, writeJSON(ctx_fromRequest_data, tx_fromStore_data, path_fromKey_data, entries_fromDisk_data)
}

func sameEntryPayload(saved_fromFile_data models.Entry, incoming_fromBody_data models.EntryInput) bool {
	if saved_fromFile_data.Item_fromFile_model != incoming_fromBody_data.Item_fromBody_model || saved_fromFile_data.Source_fromFile_model != incoming_fromBody_data.Source_fromBody_model || saved_fromFile_data.Content_fromFile_model != incoming_fromBody_data.Content_fromBody_model {
		return false
	}
	if saved_fromFile_data.Suggestion_fromFile_model == nil || incoming_fromBody_data.Suggestion_fromBody_model == nil {
		if saved_fromFile_data.Suggestion_fromFile_model != nil || incoming_fromBody_data.Suggestion_fromBody_model != nil {
			return false
		}
	} else if *saved_fromFile_data.Suggestion_fromFile_model != *incoming_fromBody_data.Suggestion_fromBody_model {
		return false
	}
	if saved_fromFile_data.Time_fromFile_model == nil || incoming_fromBody_data.Time_fromBody_model == nil {
		return saved_fromFile_data.Time_fromFile_model == nil && incoming_fromBody_data.Time_fromBody_model == nil
	}
	return *saved_fromFile_data.Time_fromFile_model == *incoming_fromBody_data.Time_fromBody_model
}

func ReviewObservation(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromRequest_data models.ObservationReview) (models.Entry, error) {
	if input_fromRequest_data.Decision_fromBody_model != models.Accepted_fromReview_model && input_fromRequest_data.Decision_fromBody_model != models.Dismissed_fromReview_model {
		return models.Entry{}, models.Invalid_fromInput_model
	}
	if _, err_fromDraft_data := readDraft(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromDraft_data != nil {
		return models.Entry{}, err_fromDraft_data
	}
	if err_fromRecording_data := recordingExists(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromRecording_data != nil {
		return models.Entry{}, err_fromRecording_data
	}
	path_fromKey_data := recordingPath(key_fromRoute_data) + "/observations.json"
	entries_fromDisk_data, err_fromRead_data := readEntries(ctx_fromRequest_data, tx_fromStore_data, path_fromKey_data)
	if err_fromRead_data != nil {
		return models.Entry{}, err_fromRead_data
	}
	index_fromObservation_data := slices.IndexFunc(entries_fromDisk_data, func(entry_fromList_data models.Entry) bool {
		return entry_fromList_data.ID_fromFile_model == key_fromRoute_data.Observation_fromRoute_model
	})
	if index_fromObservation_data < 0 {
		return models.Entry{}, models.Missing_fromLookup_model
	}
	entry_fromObservation_data := entries_fromDisk_data[index_fromObservation_data]
	if entry_fromObservation_data.Decision_fromFile_model != "" {
		if entry_fromObservation_data.Decision_fromFile_model == input_fromRequest_data.Decision_fromBody_model {
			return entry_fromObservation_data, nil
		}
		return models.Entry{}, models.Conflict_fromState_model
	}
	if input_fromRequest_data.Decision_fromBody_model == models.Accepted_fromReview_model {
		note_fromReview_data, err_fromNote_data := AddNote(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, models.Note{
			Item_fromFile_model:      entry_fromObservation_data.Item_fromFile_model,
			Source_fromFile_model:    "manager",
			Content_fromFile_model:   entry_fromObservation_data.Content_fromFile_model,
			Recording_fromFile_model: key_fromRoute_data.Recording_fromRoute_model,
			Time_fromFile_model:      entry_fromObservation_data.Time_fromFile_model,
		})
		if err_fromNote_data != nil {
			return models.Entry{}, err_fromNote_data
		}
		entry_fromObservation_data.NoteID_fromFile_model = note_fromReview_data.ID_fromFile_model
	}
	entry_fromObservation_data.Decision_fromFile_model = input_fromRequest_data.Decision_fromBody_model
	entries_fromDisk_data[index_fromObservation_data] = entry_fromObservation_data
	return entry_fromObservation_data, writeJSON(ctx_fromRequest_data, tx_fromStore_data, path_fromKey_data, entries_fromDisk_data)
}
