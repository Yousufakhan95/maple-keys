package data

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"maps"
	"path"
	"slices"
	"strconv"
	"strings"

	"patry-hackathon/backend/internal/features/inspection/models"
)

func mediaFormats() map[string]string {
	return map[string]string{
		"image/jpeg": ".jpg",
		"image/png":  ".png",
		"image/webp": ".webp",
		"audio/wav":  ".wav",
		"audio/webm": ".weba",
		"video/webm": ".webm",
		"audio/mpeg": ".mp3",
		"audio/mp4":  ".m4a",
		"video/mp4":  ".mp4",
	}
}

func photoReference(key_fromRoute_data models.Key, id_fromFile_data, mime_fromFile_data string) models.Media {
	base_fromKey_data := "/api/" + visitPath(key_fromRoute_data)
	if key_fromRoute_data.Visit_fromRoute_model != "turnover" {
		base_fromKey_data += "/items/" + strconv.Itoa(key_fromRoute_data.Item_fromRoute_model)
	}
	return models.Media{
		ID_fromFile_model:   id_fromFile_data,
		Item_fromFile_model: key_fromRoute_data.Item_fromRoute_model,
		Type_fromFile_model: mime_fromFile_data,
		URL_forClient_model: base_fromKey_data + "/photos/" + id_fromFile_data,
	}
}

func photoFormats(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key) (map[string]string, error) {
	names_fromDisk_data, err_fromList_data := listFiles(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/photos")
	if err_fromList_data != nil {
		return nil, err_fromList_data
	}
	photos_fromDisk_data := make(map[string]string, len(names_fromDisk_data))
	formats_fromMedia_data := mediaFormats()
	for _, name_fromDisk_data := range names_fromDisk_data {
		for mime_fromMap_data, suffix_fromMap_data := range formats_fromMedia_data {
			id_fromName_data, matched_fromSuffix_data := strings.CutSuffix(name_fromDisk_data, suffix_fromMap_data)
			if matched_fromSuffix_data && strings.HasPrefix(mime_fromMap_data, "image/") && models.ValidID(id_fromName_data) {
				photos_fromDisk_data[id_fromName_data] = mime_fromMap_data
			}
		}
	}
	return photos_fromDisk_data, nil
}

func itemPhotos(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, ids_fromItem_data []string, formats_fromDisk_data map[string]string) ([]models.Media, error) {
	photos_forClient_data := make([]models.Media, 0, len(ids_fromItem_data))
	for _, id_fromItem_data := range ids_fromItem_data {
		if mime_fromDisk_data, found_fromDisk_data := formats_fromDisk_data[id_fromItem_data]; found_fromDisk_data {
			photo_fromDisk_data := photoReference(key_fromRoute_data, id_fromItem_data, mime_fromDisk_data)
			metadata_fromDisk_data, err_fromMetadata_data := readStoredMetadata(ctx_fromRequest_data, tx_fromStore_data, photoMetadataPath(key_fromRoute_data, id_fromItem_data))
			if err_fromMetadata_data != nil {
				return nil, err_fromMetadata_data
			}
			if metadata_fromDisk_data != nil {
				photo_fromDisk_data.Metadata_fromFile_model = &metadata_fromDisk_data.Metadata_fromFile_model
			}
			photos_forClient_data = append(photos_forClient_data, photo_fromDisk_data)
		}
	}
	return photos_forClient_data, nil
}

func photoMetadataPath(key_fromRoute_data models.Key, id_fromFile_data string) string {
	return path.Join(visitPath(key_fromRoute_data), "photos", id_fromFile_data+".metadata.json")
}

func readStoredMetadata(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, path_fromKey_data string) (*models.StoredMetadata, error) {
	metadata_fromFile_data, err_fromRead_data := readJSON[models.StoredMetadata](ctx_fromRequest_data, tx_fromStore_data, path_fromKey_data)
	if errors.Is(err_fromRead_data, models.Missing_fromLookup_model) {
		return nil, nil
	}
	if err_fromRead_data != nil {
		return nil, err_fromRead_data
	}
	return &metadata_fromFile_data, nil
}

func digestMedia(bytes_fromFile_data []byte) string {
	digest_fromBytes_data := sha256.Sum256(bytes_fromFile_data)
	return hex.EncodeToString(digest_fromBytes_data[:])
}

func sameMediaMetadata(saved_fromFile_data models.MediaMetadata, incoming_fromBody_data models.MediaMetadata) bool {
	savedBytes_fromMetadata_data, err_fromSaved_data := json.Marshal(saved_fromFile_data)
	incomingBytes_fromMetadata_data, err_fromIncoming_data := json.Marshal(incoming_fromBody_data)
	return err_fromSaved_data == nil && err_fromIncoming_data == nil && bytes.Equal(savedBytes_fromMetadata_data, incomingBytes_fromMetadata_data)
}

func findPhotoByClientID(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, metadata_fromBody_data *models.MediaMetadata, bytes_fromBody_data []byte) (models.Media, bool, error) {
	if metadata_fromBody_data == nil {
		return models.Media{}, false, nil
	}
	files_fromDisk_data, err_fromList_data := listFiles(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/photos")
	if err_fromList_data != nil {
		return models.Media{}, false, err_fromList_data
	}
	formats_fromDisk_data, err_fromFormats_data := photoFormats(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromFormats_data != nil {
		return models.Media{}, false, err_fromFormats_data
	}
	for _, file_fromDisk_data := range files_fromDisk_data {
		id_fromFile_data, matched_fromSuffix_data := strings.CutSuffix(file_fromDisk_data, ".metadata.json")
		if !matched_fromSuffix_data {
			continue
		}
		stored_fromFile_data, err_fromMetadata_data := readStoredMetadata(ctx_fromRequest_data, tx_fromStore_data, photoMetadataPath(key_fromRoute_data, id_fromFile_data))
		if err_fromMetadata_data != nil {
			return models.Media{}, false, err_fromMetadata_data
		}
		if stored_fromFile_data == nil || stored_fromFile_data.Metadata_fromFile_model.ClientID_fromMultipart_model != metadata_fromBody_data.ClientID_fromMultipart_model {
			continue
		}
		mime_fromDisk_data, found_fromFormat_data := formats_fromDisk_data[id_fromFile_data]
		if !found_fromFormat_data {
			return models.Media{}, false, models.Conflict_fromState_model
		}
		path_fromPhoto_data := visitPath(key_fromRoute_data) + "/photos/" + id_fromFile_data + mediaFormats()[mime_fromDisk_data]
		bytes_fromDisk_data, err_fromRead_data := readFile(ctx_fromRequest_data, tx_fromStore_data, path_fromPhoto_data)
		if err_fromRead_data != nil {
			return models.Media{}, false, err_fromRead_data
		}
		if stored_fromFile_data.Item_fromFile_model != key_fromRoute_data.Item_fromRoute_model || stored_fromFile_data.Digest_fromFile_model != digestMedia(bytes_fromBody_data) || stored_fromFile_data.Digest_fromFile_model != digestMedia(bytes_fromDisk_data) || !sameMediaMetadata(stored_fromFile_data.Metadata_fromFile_model, *metadata_fromBody_data) {
			return models.Media{}, false, models.Conflict_fromState_model
		}
		photo_forClient_data := photoReference(key_fromRoute_data, id_fromFile_data, mime_fromDisk_data)
		photo_forClient_data.Metadata_fromFile_model = &stored_fromFile_data.Metadata_fromFile_model
		return photo_forClient_data, true, nil
	}
	return models.Media{}, false, nil
}

type photoOwner struct {
	inspection_fromFile_data models.Inspection
	itemIndex_fromKey_data   int
}

func readPhotoOwner(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key) (photoOwner, error) {
	visit_fromKey_data := key_fromRoute_data
	if visit_fromKey_data.Visit_fromRoute_model == "turnover" {
		visit_fromKey_data.Visit_fromRoute_model = "move-out"
	}
	inspection_fromFile_data, err_fromRead_data := readInspection(ctx_fromRequest_data, tx_fromStore_data, visit_fromKey_data)
	if err_fromRead_data != nil {
		return photoOwner{}, err_fromRead_data
	}
	if key_fromRoute_data.Visit_fromRoute_model == "turnover" {
		if inspection_fromFile_data.Status_fromFile_model != "final" {
			return photoOwner{}, models.Conflict_fromState_model
		}
		return photoOwner{}, nil
	}
	index_fromItem_data, err_fromItem_data := itemIndex(inspection_fromFile_data, key_fromRoute_data.Item_fromRoute_model)
	return photoOwner{inspection_fromFile_data, index_fromItem_data}, err_fromItem_data
}

func AddPhoto(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromRequest_data models.File) (models.Media, error) {
	if key_fromRoute_data.Visit_fromRoute_model == "turnover" && input_fromRequest_data.Metadata_fromMultipart_model != nil {
		return models.Media{}, models.Invalid_fromInput_model
	}
	owner_fromKey_data, err_fromOwner_data := readPhotoOwner(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromOwner_data != nil {
		return models.Media{}, err_fromOwner_data
	}
	photo_fromExisting_data, found_fromExisting_data, err_fromExisting_data := findPhotoByClientID(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, input_fromRequest_data.Metadata_fromMultipart_model, input_fromRequest_data.Bytes_fromBody_model)
	if err_fromExisting_data != nil || found_fromExisting_data {
		return photo_fromExisting_data, err_fromExisting_data
	}
	photo_forClient_data := photoReference(key_fromRoute_data, newID(), input_fromRequest_data.Type_fromHeader_model)
	photo_forClient_data.Metadata_fromFile_model = input_fromRequest_data.Metadata_fromMultipart_model
	base_fromKey_data := visitPath(key_fromRoute_data)
	if key_fromRoute_data.Visit_fromRoute_model == "turnover" {
		if err_fromStatus_data := requireTurnover(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromStatus_data != nil {
			return models.Media{}, err_fromStatus_data
		}
	} else {
		inspection_fromFile_data := owner_fromKey_data.inspection_fromFile_data
		item_fromFile_data := &inspection_fromFile_data.Items_fromFile_model[owner_fromKey_data.itemIndex_fromKey_data]
		missingOriginal_fromItem_data := inspection_fromFile_data.Status_fromFile_model == "final" && key_fromRoute_data.Visit_fromRoute_model == "move-in" && len(item_fromFile_data.Photos_fromFile_model) == 0
		if missingOriginal_fromItem_data {
			outgoing_fromRoute_data := key_fromRoute_data
			outgoing_fromRoute_data.Visit_fromRoute_model = "move-out"
			visit_fromFiles_data, err_fromVisit_data := readInspection(ctx_fromRequest_data, tx_fromStore_data, outgoing_fromRoute_data)
			if err_fromVisit_data != nil && !errors.Is(err_fromVisit_data, models.Missing_fromLookup_model) {
				return models.Media{}, err_fromVisit_data
			}
			if visit_fromFiles_data.Status_fromFile_model == "final" {
				return models.Media{}, models.Conflict_fromState_model
			}
		} else if inspection_fromFile_data.Status_fromFile_model != "draft" {
			return models.Media{}, models.Conflict_fromState_model
		}
		item_fromFile_data.Photos_fromFile_model = append(item_fromFile_data.Photos_fromFile_model, photo_forClient_data.ID_fromFile_model)
		if err_fromWrite_data := writeJSON(ctx_fromRequest_data, tx_fromStore_data, base_fromKey_data+"/inspection.json", inspection_fromFile_data); err_fromWrite_data != nil {
			return models.Media{}, err_fromWrite_data
		}
	}
	path_fromPhoto_data := base_fromKey_data + "/photos/" + photo_forClient_data.ID_fromFile_model + mediaFormats()[input_fromRequest_data.Type_fromHeader_model]
	if err_fromWrite_data := writeFile(ctx_fromRequest_data, tx_fromStore_data, path_fromPhoto_data, input_fromRequest_data.Bytes_fromBody_model); err_fromWrite_data != nil {
		return models.Media{}, err_fromWrite_data
	}
	if input_fromRequest_data.Metadata_fromMultipart_model != nil {
		stored_forPhoto_data := models.StoredMetadata{Metadata_fromFile_model: *input_fromRequest_data.Metadata_fromMultipart_model, Item_fromFile_model: key_fromRoute_data.Item_fromRoute_model, Digest_fromFile_model: digestMedia(input_fromRequest_data.Bytes_fromBody_model)}
		if err_fromWrite_data := writeJSON(ctx_fromRequest_data, tx_fromStore_data, photoMetadataPath(key_fromRoute_data, photo_forClient_data.ID_fromFile_model), stored_forPhoto_data); err_fromWrite_data != nil {
			return models.Media{}, err_fromWrite_data
		}
	}
	return photo_forClient_data, nil
}

func ListPhotos(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, _ models.Empty) ([]models.Media, error) {
	owner_fromKey_data, err_fromOwner_data := readPhotoOwner(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromOwner_data != nil {
		return nil, err_fromOwner_data
	}
	formats_fromDisk_data, err_fromList_data := photoFormats(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromList_data != nil {
		return nil, err_fromList_data
	}
	var ids_fromOwner_data []string
	if key_fromRoute_data.Visit_fromRoute_model == "turnover" {
		ids_fromOwner_data = slices.Sorted(maps.Keys(formats_fromDisk_data))
	} else {
		ids_fromOwner_data = owner_fromKey_data.inspection_fromFile_data.Items_fromFile_model[owner_fromKey_data.itemIndex_fromKey_data].Photos_fromFile_model
	}
	return itemPhotos(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, ids_fromOwner_data, formats_fromDisk_data)
}

func GetPhoto(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, _ models.Empty) (models.File, error) {
	photos_fromList_data, err_fromList_data := ListPhotos(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, models.Empty{})
	if err_fromList_data != nil {
		return models.File{}, err_fromList_data
	}
	for _, photo_fromList_data := range photos_fromList_data {
		if photo_fromList_data.ID_fromFile_model == key_fromRoute_data.Photo_fromRoute_model {
			path_fromPhoto_data := visitPath(key_fromRoute_data) + "/photos/" + photo_fromList_data.ID_fromFile_model + mediaFormats()[photo_fromList_data.Type_fromFile_model]
			bytes_fromFile_data, err_fromFile_data := readFile(ctx_fromRequest_data, tx_fromStore_data, path_fromPhoto_data)
			return models.File{Type_fromHeader_model: photo_fromList_data.Type_fromFile_model, Bytes_fromBody_model: bytes_fromFile_data}, err_fromFile_data
		}
	}
	return models.File{}, models.Missing_fromLookup_model
}

func DeletePhoto(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, _ models.Empty) (models.Empty, error) {
	owner_fromKey_data, err_fromOwner_data := readPhotoOwner(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromOwner_data != nil {
		return models.Empty{}, err_fromOwner_data
	}
	base_fromKey_data := visitPath(key_fromRoute_data)
	id_fromKey_data := key_fromRoute_data.Photo_fromRoute_model
	if key_fromRoute_data.Visit_fromRoute_model == "turnover" {
		if err_fromStatus_data := requireTurnover(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromStatus_data != nil {
			return models.Empty{}, err_fromStatus_data
		}
	} else {
		inspection_fromFile_data := owner_fromKey_data.inspection_fromFile_data
		if inspection_fromFile_data.Status_fromFile_model != "draft" {
			return models.Empty{}, models.Conflict_fromState_model
		}
		item_fromFile_data := &inspection_fromFile_data.Items_fromFile_model[owner_fromKey_data.itemIndex_fromKey_data]
		index_fromPhoto_data := slices.Index(item_fromFile_data.Photos_fromFile_model, id_fromKey_data)
		if index_fromPhoto_data < 0 {
			return models.Empty{}, models.Missing_fromLookup_model
		}
		item_fromFile_data.Photos_fromFile_model = slices.Delete(item_fromFile_data.Photos_fromFile_model, index_fromPhoto_data, index_fromPhoto_data+1)
		if err_fromWrite_data := writeJSON(ctx_fromRequest_data, tx_fromStore_data, base_fromKey_data+"/inspection.json", inspection_fromFile_data); err_fromWrite_data != nil {
			return models.Empty{}, err_fromWrite_data
		}
	}
	formats_fromDisk_data, err_fromList_data := photoFormats(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromList_data != nil {
		return models.Empty{}, err_fromList_data
	}
	mime_fromDisk_data, found_fromDisk_data := formats_fromDisk_data[id_fromKey_data]
	if !found_fromDisk_data {
		return models.Empty{}, models.Missing_fromLookup_model
	}
	if err_fromDelete_data := removePath(ctx_fromRequest_data, tx_fromStore_data, base_fromKey_data+"/photos/"+id_fromKey_data+mediaFormats()[mime_fromDisk_data]); err_fromDelete_data != nil {
		return models.Empty{}, err_fromDelete_data
	}
	return models.Empty{}, removePath(ctx_fromRequest_data, tx_fromStore_data, photoMetadataPath(key_fromRoute_data, id_fromKey_data))
}
