package inspectionhttp

import "math/bits"

func webmTrackTypes(bytes_fromFile_api []byte) trackTypes {
	const segment_fromFormat_api = 0x18538067
	const tracks_fromFormat_api = 0x1654ae6b
	const entry_fromFormat_api = 0xae
	const type_fromFormat_api = 0x83
	segment_fromFile_api, _ := webmElement(bytes_fromFile_api, segment_fromFormat_api)
	tracks_fromSegment_api, _ := webmElement(segment_fromFile_api, tracks_fromFormat_api)
	var result_fromTracks_api trackTypes
	for len(tracks_fromSegment_api) > 0 {
		entry_fromTracks_api, rest_fromTracks_api := webmElement(tracks_fromSegment_api, entry_fromFormat_api)
		if entry_fromTracks_api == nil {
			break
		}
		type_fromEntry_api, _ := webmElement(entry_fromTracks_api, type_fromFormat_api)
		if len(type_fromEntry_api) != 1 {
			return trackTypes{}
		}
		switch type_fromEntry_api[0] {
		case 1:
			result_fromTracks_api.Video_fromTracks_api = true
		case 2:
			result_fromTracks_api.Audio_fromTracks_api = true
		}
		tracks_fromSegment_api = rest_fromTracks_api
	}
	return result_fromTracks_api
}

func webmElement(bytes_fromParent_api []byte, wanted_fromFormat_api uint32) ([]byte, []byte) {
	for len(bytes_fromParent_api) > 0 {
		width_fromID_api := bits.LeadingZeros8(bytes_fromParent_api[0]) + 1
		if width_fromID_api > 4 || len(bytes_fromParent_api) <= width_fromID_api {
			return nil, nil
		}
		var id_fromHeader_api uint32
		for _, byte_fromID_api := range bytes_fromParent_api[:width_fromID_api] {
			id_fromHeader_api = id_fromHeader_api<<8 | uint32(byte_fromID_api)
		}
		bytes_fromParent_api = bytes_fromParent_api[width_fromID_api:]
		width_fromSize_api := bits.LeadingZeros8(bytes_fromParent_api[0]) + 1
		if width_fromSize_api > 8 || len(bytes_fromParent_api) < width_fromSize_api {
			return nil, nil
		}
		var size_fromHeader_api uint64
		for _, byte_fromSize_api := range bytes_fromParent_api[:width_fromSize_api] {
			size_fromHeader_api = size_fromHeader_api<<8 | uint64(byte_fromSize_api)
		}
		mask_fromSize_api := uint64(1)<<(7*width_fromSize_api) - 1
		size_fromHeader_api &= mask_fromSize_api
		bytes_fromParent_api = bytes_fromParent_api[width_fromSize_api:]
		if size_fromHeader_api == mask_fromSize_api {
			size_fromHeader_api = uint64(len(bytes_fromParent_api))
		}
		if size_fromHeader_api > uint64(len(bytes_fromParent_api)) {
			return nil, nil
		}
		if id_fromHeader_api == wanted_fromFormat_api {
			return bytes_fromParent_api[:size_fromHeader_api], bytes_fromParent_api[size_fromHeader_api:]
		}
		bytes_fromParent_api = bytes_fromParent_api[size_fromHeader_api:]
	}
	return nil, nil
}
