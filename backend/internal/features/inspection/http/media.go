package inspectionhttp

import (
	"bytes"
	"context"
	"encoding/binary"
	jsonv2 "encoding/json/v2"
	"errors"
	"image/jpeg"
	"image/png"
	"io"
	"net/http"
	"time"

	"patry-hackathon/backend/internal/features/inspection/models"
)

type UploadKind uint8

const (
	Photo_fromRoute_api UploadKind = iota
	Recording_fromRoute_api
	Report_fromRoute_api
)

func (kind_fromRoute_api UploadKind) bodyLimit() int64 {
	switch kind_fromRoute_api {
	case Photo_fromRoute_api:
		return 12 << 20
	case Recording_fromRoute_api:
		return 64 << 20
	case Report_fromRoute_api:
		return 20 << 20
	}
	return 0
}

func Upload(operation_fromInjection_api operation[models.File, models.Media], kind_fromRoute_api UploadKind) http.Handler {
	return handler(operation_fromInjection_api, kind_fromRoute_api.readUpload, writeJSON[models.Media])
}

func (kind_fromRoute_api UploadKind) readUpload(ctx_fromRequest_api context.Context, request_fromClient_api *http.Request) (models.File, error) {
	if err_fromContext_api := ctx_fromRequest_api.Err(); err_fromContext_api != nil {
		return models.File{}, err_fromContext_api
	}
	if request_fromClient_api.ContentLength > kind_fromRoute_api.bodyLimit() {
		return models.File{}, tooLarge_fromBody_api
	}
	request_fromClient_api.Body = http.MaxBytesReader(nil, request_fromClient_api.Body, kind_fromRoute_api.bodyLimit())
	reader_fromBody_api, err_fromBody_api := request_fromClient_api.MultipartReader()
	if err_fromBody_api != nil {
		return models.File{}, unsupported_fromBody_api
	}
	var bytes_fromFile_api []byte
	var metadata_fromForm_api *models.MediaMetadata
	fileFound_fromForm_api := false
	metadataFound_fromForm_api := false
	for {
		part_fromForm_api, err_fromPart_api := reader_fromBody_api.NextPart()
		if errors.Is(err_fromPart_api, io.EOF) {
			break
		}
		if err_fromPart_api != nil {
			return models.File{}, uploadError(err_fromPart_api)
		}
		switch part_fromForm_api.FormName() {
		case "file":
			if fileFound_fromForm_api || part_fromForm_api.FileName() == "" {
				return models.File{}, models.Invalid_fromInput_model
			}
			fileFound_fromForm_api = true
			var err_fromRead_api error
			bytes_fromFile_api, err_fromRead_api = io.ReadAll(part_fromForm_api)
			if err_fromRead_api != nil {
				return models.File{}, uploadError(err_fromRead_api)
			}
		case "metadata":
			if metadataFound_fromForm_api || part_fromForm_api.FileName() != "" {
				return models.File{}, models.Invalid_fromInput_model
			}
			metadataFound_fromForm_api = true
			bytes_fromMetadata_api, err_fromRead_api := io.ReadAll(io.LimitReader(part_fromForm_api, (1<<20)+1))
			if err_fromRead_api != nil {
				return models.File{}, uploadError(err_fromRead_api)
			}
			if len(bytes_fromMetadata_api) > 1<<20 {
				return models.File{}, tooLarge_fromBody_api
			}
			var parsed_fromMetadata_api models.MediaMetadata
			if err_fromJSON_api := jsonv2.Unmarshal(bytes_fromMetadata_api, &parsed_fromMetadata_api, jsonv2.RejectUnknownMembers(true)); err_fromJSON_api != nil {
				return models.File{}, models.Invalid_fromInput_model
			}
			if err_fromValidate_api := validateMetadata(parsed_fromMetadata_api); err_fromValidate_api != nil {
				return models.File{}, err_fromValidate_api
			}
			metadata_fromForm_api = &parsed_fromMetadata_api
		default:
			return models.File{}, models.Invalid_fromInput_model
		}
	}
	if !fileFound_fromForm_api || len(bytes_fromFile_api) == 0 {
		return models.File{}, models.Invalid_fromInput_model
	}
	if metadata_fromForm_api != nil {
		if kind_fromRoute_api == Report_fromRoute_api {
			return models.File{}, models.Invalid_fromInput_model
		}
		if kind_fromRoute_api == Photo_fromRoute_api && metadata_fromForm_api.Source_fromMultipart_model != "" && metadata_fromForm_api.Source_fromMultipart_model != "camera" && metadata_fromForm_api.Source_fromMultipart_model != "library" {
			return models.File{}, models.Invalid_fromInput_model
		}
	}
	var format_fromBytes_api string
	if kind_fromRoute_api == Recording_fromRoute_api {
		var tracks_fromFile_api trackTypes
		format_fromBytes_api, tracks_fromFile_api = recordingFormat(bytes_fromFile_api)
		if format_fromBytes_api != "" && metadata_fromForm_api != nil {
			if metadata_fromForm_api.Audio_fromMultipart_model != nil && *metadata_fromForm_api.Audio_fromMultipart_model != tracks_fromFile_api.Audio_fromTracks_api {
				return models.File{}, models.Invalid_fromInput_model
			}
			if metadata_fromForm_api.Video_fromMultipart_model != nil && *metadata_fromForm_api.Video_fromMultipart_model != tracks_fromFile_api.Video_fromTracks_api {
				return models.File{}, models.Invalid_fromInput_model
			}
		}
	} else {
		format_fromBytes_api = kind_fromRoute_api.detectFormat(bytes_fromFile_api)
	}
	if format_fromBytes_api == "" {
		return models.File{}, unsupported_fromBody_api
	}
	return models.File{Type_fromHeader_model: format_fromBytes_api, Bytes_fromBody_model: bytes_fromFile_api, Metadata_fromMultipart_model: metadata_fromForm_api}, nil
}

func uploadError(err_fromForm_api error) error {
	if _, ok_fromError_api := errors.AsType[*http.MaxBytesError](err_fromForm_api); ok_fromError_api {
		return tooLarge_fromBody_api
	}
	return models.Invalid_fromInput_model
}

func (kind_fromRoute_api UploadKind) detectFormat(bytes_fromPart_api []byte) string {
	format_fromBytes_api := http.DetectContentType(bytes_fromPart_api)
	switch kind_fromRoute_api {
	case Photo_fromRoute_api:
		switch format_fromBytes_api {
		case "image/jpeg":
			if _, err_fromJPEG_api := jpeg.DecodeConfig(bytes.NewReader(bytes_fromPart_api)); err_fromJPEG_api == nil && bytes.Contains(bytes_fromPart_api, []byte{0xff, 0xd9}) {
				return format_fromBytes_api
			}
		case "image/png":
			if _, err_fromPNG_api := png.DecodeConfig(bytes.NewReader(bytes_fromPart_api)); err_fromPNG_api == nil && bytes.HasSuffix(bytes_fromPart_api, []byte("IEND\xaeB\x60\x82")) {
				return format_fromBytes_api
			}
		case "image/webp":
			if len(bytes_fromPart_api) > 20 && int64(binary.LittleEndian.Uint32(bytes_fromPart_api[4:8]))+8 == int64(len(bytes_fromPart_api)) {
				return format_fromBytes_api
			}
		}
	case Report_fromRoute_api:
		if format_fromBytes_api == "application/pdf" && bytes.HasSuffix(bytes.TrimSpace(bytes_fromPart_api), []byte("%%EOF")) {
			return format_fromBytes_api
		}
	}
	return ""
}

func recordingFormat(bytes_fromPart_api []byte) (string, trackTypes) {
	var tracks_fromFile_api trackTypes
	var container_fromFile_api string
	switch http.DetectContentType(bytes_fromPart_api) {
	case "audio/wave", "audio/wav":
		return "audio/wav", trackTypes{Audio_fromTracks_api: true}
	case "audio/mpeg":
		return "audio/mpeg", trackTypes{Audio_fromTracks_api: true}
	case "video/webm":
		tracks_fromFile_api = webmTrackTypes(bytes_fromPart_api)
		container_fromFile_api = "webm"
	default:
		if len(bytes_fromPart_api) >= 4 && bytes_fromPart_api[0] == 0xff && bytes_fromPart_api[1]&0xe6 == 0xe2 {
			return "audio/mpeg", trackTypes{Audio_fromTracks_api: true}
		}
		if len(bytes_fromPart_api) < 12 || !bytes.Equal(bytes_fromPart_api[4:8], []byte("ftyp")) {
			return "", trackTypes{}
		}
		var valid_fromFile_api bool
		tracks_fromFile_api, valid_fromFile_api = mp4TrackTypes(bytes_fromPart_api)
		if !valid_fromFile_api {
			return "", trackTypes{}
		}
		container_fromFile_api = "mp4"
	}
	if tracks_fromFile_api.Video_fromTracks_api {
		return "video/" + container_fromFile_api, tracks_fromFile_api
	}
	if tracks_fromFile_api.Audio_fromTracks_api {
		return "audio/" + container_fromFile_api, tracks_fromFile_api
	}
	return "", trackTypes{}
}

type trackTypes struct {
	Audio_fromTracks_api bool
	Video_fromTracks_api bool
}

func validateMetadata(metadata_fromBody_api models.MediaMetadata) error {
	if !models.ValidID(metadata_fromBody_api.ClientID_fromMultipart_model) {
		return models.Invalid_fromInput_model
	}
	if _, err_fromCreated_api := time.Parse(time.RFC3339Nano, metadata_fromBody_api.Created_fromMultipart_model); err_fromCreated_api != nil {
		return models.Invalid_fromInput_model
	}
	if len(metadata_fromBody_api.Captured_fromMultipart_model) > 0 && !bytes.Equal(bytes.TrimSpace(metadata_fromBody_api.Captured_fromMultipart_model), []byte("null")) {
		var captured_fromMetadata_api string
		if err_fromCaptured_api := jsonv2.Unmarshal(metadata_fromBody_api.Captured_fromMultipart_model, &captured_fromMetadata_api); err_fromCaptured_api != nil {
			return models.Invalid_fromInput_model
		}
		if _, err_fromCaptured_api := time.Parse(time.RFC3339Nano, captured_fromMetadata_api); err_fromCaptured_api != nil {
			return models.Invalid_fromInput_model
		}
	}
	if metadata_fromBody_api.SessionID_fromMultipart_model != "" && !models.ValidID(metadata_fromBody_api.SessionID_fromMultipart_model) {
		return models.Invalid_fromInput_model
	}
	if metadata_fromBody_api.Duration_fromMultipart_model != nil && *metadata_fromBody_api.Duration_fromMultipart_model < 0 {
		return models.Invalid_fromInput_model
	}
	for _, bookmark_fromList_api := range metadata_fromBody_api.Bookmarks_fromMultipart_model {
		if bookmark_fromList_api.Item_fromMultipart_model <= 0 || bookmark_fromList_api.Time_fromMultipart_model == nil || *bookmark_fromList_api.Time_fromMultipart_model < 0 {
			return models.Invalid_fromInput_model
		}
	}
	return nil
}

func mp4TrackTypes(bytes_fromFile_api []byte) (trackTypes, bool) {
	var tracks_fromFile_api trackTypes
	boxes_fromFile_api, valid_fromBoxes_api := mp4Boxes(bytes_fromFile_api)
	if !valid_fromBoxes_api {
		return tracks_fromFile_api, false
	}
	foundFileType_fromBoxes_api := false
	foundMovie_fromBoxes_api := false
	foundMediaData_fromBoxes_api := false
	for _, box_fromList_api := range boxes_fromFile_api {
		switch box_fromList_api.Kind_fromBox_api {
		case "ftyp":
			foundFileType_fromBoxes_api = true
		case "mdat":
			foundMediaData_fromBoxes_api = foundMediaData_fromBoxes_api || len(box_fromList_api.Data_fromBox_api) > 0
		case "moov":
			foundMovie_fromBoxes_api = true
			movieBoxes_fromFile_api, valid_fromMovie_api := mp4Boxes(box_fromList_api.Data_fromBox_api)
			if !valid_fromMovie_api {
				return trackTypes{}, false
			}
			for _, movieBox_fromList_api := range movieBoxes_fromFile_api {
				if movieBox_fromList_api.Kind_fromBox_api != "trak" {
					continue
				}
				trackBoxes_fromFile_api, valid_fromTrack_api := mp4Boxes(movieBox_fromList_api.Data_fromBox_api)
				if !valid_fromTrack_api {
					return trackTypes{}, false
				}
				for _, trackBox_fromList_api := range trackBoxes_fromFile_api {
					if trackBox_fromList_api.Kind_fromBox_api != "mdia" {
						continue
					}
					mediaBoxes_fromFile_api, valid_fromMedia_api := mp4Boxes(trackBox_fromList_api.Data_fromBox_api)
					if !valid_fromMedia_api {
						return trackTypes{}, false
					}
					for _, mediaBox_fromList_api := range mediaBoxes_fromFile_api {
						if mediaBox_fromList_api.Kind_fromBox_api == "hdlr" {
							if len(mediaBox_fromList_api.Data_fromBox_api) < 12 {
								return trackTypes{}, false
							}
							switch string(mediaBox_fromList_api.Data_fromBox_api[8:12]) {
							case "soun":
								tracks_fromFile_api.Audio_fromTracks_api = true
							case "vide":
								tracks_fromFile_api.Video_fromTracks_api = true
							}
						}
					}
				}
			}
		}
	}
	return tracks_fromFile_api, foundFileType_fromBoxes_api && foundMovie_fromBoxes_api && foundMediaData_fromBoxes_api && (tracks_fromFile_api.Audio_fromTracks_api || tracks_fromFile_api.Video_fromTracks_api)
}

type mp4Box struct {
	Kind_fromBox_api string
	Data_fromBox_api []byte
}

func mp4Boxes(bytes_fromContainer_api []byte) ([]mp4Box, bool) {
	boxes_fromContainer_api := []mp4Box{}
	for len(bytes_fromContainer_api) > 0 {
		const maxBoxes_fromContainer_api = 100000
		if len(boxes_fromContainer_api) >= maxBoxes_fromContainer_api {
			return nil, false
		}
		if len(bytes_fromContainer_api) < 8 {
			return nil, false
		}
		size_fromHeader_api := uint64(binary.BigEndian.Uint32(bytes_fromContainer_api[:4]))
		headerSize_fromHeader_api := uint64(8)
		switch size_fromHeader_api {
		case 1:
			if len(bytes_fromContainer_api) < 16 {
				return nil, false
			}
			size_fromHeader_api = binary.BigEndian.Uint64(bytes_fromContainer_api[8:16])
			headerSize_fromHeader_api = 16
		case 0:
			size_fromHeader_api = uint64(len(bytes_fromContainer_api))
		}
		if size_fromHeader_api < headerSize_fromHeader_api || size_fromHeader_api > uint64(len(bytes_fromContainer_api)) {
			return nil, false
		}
		boxes_fromContainer_api = append(boxes_fromContainer_api, mp4Box{Kind_fromBox_api: string(bytes_fromContainer_api[4:8]), Data_fromBox_api: bytes_fromContainer_api[headerSize_fromHeader_api:size_fromHeader_api]})
		bytes_fromContainer_api = bytes_fromContainer_api[size_fromHeader_api:]
	}
	return boxes_fromContainer_api, true
}

func writeFile(_ context.Context, response_toClient_api http.ResponseWriter, request_fromClient_api *http.Request, file_fromData_api models.File) error {
	response_toClient_api.Header().Set("Content-Type", file_fromData_api.Type_fromHeader_model)
	response_toClient_api.Header().Set("Content-Disposition", "inline")
	response_toClient_api.Header().Set("X-Content-Type-Options", "nosniff")
	http.ServeContent(response_toClient_api, request_fromClient_api, "", time.Time{}, bytes.NewReader(file_fromData_api.Bytes_fromBody_model))
	return nil
}
