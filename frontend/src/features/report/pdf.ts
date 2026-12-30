import { PDFDocument, type PDFFont, rgb, StandardFonts } from 'pdf-lib/cjs'

import type { ReportModel, ReportSide } from './model'

const pageWidth_fromLayout_api = 612
const pageHeight_fromLayout_api = 792
const pageMargin_fromLayout_api = 48
const contentWidth_fromLayout_api =
  pageWidth_fromLayout_api - pageMargin_fromLayout_api * 2
const contentBottom_fromLayout_api = 742
const ink_fromPalette_api = rgb(0.08, 0.08, 0.08)
const secondary_fromPalette_api = rgb(0.33, 0.33, 0.33)
const rule_fromPalette_api = rgb(0.88, 0.88, 0.88)
const wash_fromPalette_api = rgb(0.96, 0.96, 0.96)
const comparisonStatuses_fromDomain_api = [
  'Worse',
  'Improved',
  'Unchanged',
  'Cannot compare',
] as const

function wrapText(
  text_fromInput_api: string,
  font_fromInput_api: PDFFont,
  size_fromInput_api: number,
  width_fromInput_api: number,
): string[] {
  const lines_fromWrap_api: string[] = []
  const paragraphs_fromText_api = text_fromInput_api
    .normalize('NFC')
    .replace(/\r\n?/gu, '\n')
    .split('\n')
  for (const paragraph_fromList_api of paragraphs_fromText_api) {
    const words_fromParagraph_api = paragraph_fromList_api
      .trim()
      .split(/\s+/u)
      .filter(Boolean)
    if (!words_fromParagraph_api.length) {
      lines_fromWrap_api.push('')
      continue
    }
    let line_fromParagraph_api = ''
    for (const word_fromList_api of words_fromParagraph_api) {
      const lineCandidate_fromCalculation_api = line_fromParagraph_api
        ? `${line_fromParagraph_api} ${word_fromList_api}`
        : word_fromList_api
      if (
        font_fromInput_api.widthOfTextAtSize(
          lineCandidate_fromCalculation_api,
          size_fromInput_api,
        ) <= width_fromInput_api
      ) {
        line_fromParagraph_api = lineCandidate_fromCalculation_api
        continue
      }
      if (line_fromParagraph_api) lines_fromWrap_api.push(line_fromParagraph_api)
      if (
        font_fromInput_api.widthOfTextAtSize(word_fromList_api, size_fromInput_api) <=
        width_fromInput_api
      ) {
        line_fromParagraph_api = word_fromList_api
        continue
      }
      let segment_fromWord_api = ''
      for (const character_fromWord_api of Array.from(word_fromList_api)) {
        const segmentCandidate_fromCalculation_api =
          segment_fromWord_api + character_fromWord_api
        if (
          segment_fromWord_api &&
          font_fromInput_api.widthOfTextAtSize(
            segmentCandidate_fromCalculation_api,
            size_fromInput_api,
          ) > width_fromInput_api
        ) {
          lines_fromWrap_api.push(segment_fromWord_api)
          segment_fromWord_api = character_fromWord_api
        } else {
          segment_fromWord_api = segmentCandidate_fromCalculation_api
        }
      }
      line_fromParagraph_api = segment_fromWord_api
    }
    if (line_fromParagraph_api) lines_fromWrap_api.push(line_fromParagraph_api)
  }
  return lines_fromWrap_api.length ? lines_fromWrap_api : ['']
}

export async function renderPdf(
  report_fromInput_api: ReportModel,
  loadPhoto_fromDependency_api: (url_fromInput_api: string) => Promise<Uint8Array>,
): Promise<Uint8Array> {
  const document_fromCreate_api = await PDFDocument.create()
  const titleFont_fromEmbed_api = await document_fromCreate_api.embedFont(
    StandardFonts.TimesRoman,
  )
  const bodyFont_fromEmbed_api = await document_fromCreate_api.embedFont(
    StandardFonts.Helvetica,
  )
  const boldFont_fromEmbed_api = await document_fromCreate_api.embedFont(
    StandardFonts.HelveticaBold,
  )
  const layout_fromState_api = {
    page: document_fromCreate_api.addPage([
      pageWidth_fromLayout_api,
      pageHeight_fromLayout_api,
    ]),
    top: pageMargin_fromLayout_api,
  }

  function addPage(): void {
    layout_fromState_api.page = document_fromCreate_api.addPage([
      pageWidth_fromLayout_api,
      pageHeight_fromLayout_api,
    ])
    layout_fromState_api.top = pageMargin_fromLayout_api
  }

  function ensureSpace(height_fromInput_api: number): boolean {
    if (layout_fromState_api.top + height_fromInput_api <= contentBottom_fromLayout_api)
      return false
    addPage()
    return true
  }

  function drawText(
    text_fromInput_api: string,
    positionX_fromInput_api: number,
    top_fromInput_api: number,
    font_fromInput_api: PDFFont,
    size_fromInput_api: number,
    color_fromInput_api = ink_fromPalette_api,
  ): void {
    layout_fromState_api.page.drawText(text_fromInput_api, {
      x: positionX_fromInput_api,
      y: pageHeight_fromLayout_api - top_fromInput_api - size_fromInput_api,
      font: font_fromInput_api,
      size: size_fromInput_api,
      color: color_fromInput_api,
    })
  }

  function drawRule(top_fromInput_api: number): void {
    layout_fromState_api.page.drawLine({
      start: {
        x: pageMargin_fromLayout_api,
        y: pageHeight_fromLayout_api - top_fromInput_api,
      },
      end: {
        x: pageWidth_fromLayout_api - pageMargin_fromLayout_api,
        y: pageHeight_fromLayout_api - top_fromInput_api,
      },
      thickness: 0.7,
      color: rule_fromPalette_api,
    })
  }

  function drawWrapped(
    text_fromInput_api: string,
    positionX_fromInput_api: number,
    width_fromInput_api: number,
    font_fromInput_api: PDFFont,
    size_fromInput_api: number,
    lineHeight_fromInput_api: number,
    color_fromInput_api = ink_fromPalette_api,
  ): number {
    const lines_fromWrap_api = wrapText(
      text_fromInput_api,
      font_fromInput_api,
      size_fromInput_api,
      width_fromInput_api,
    )
    ensureSpace(lines_fromWrap_api.length * lineHeight_fromInput_api)
    for (const [index_fromList_api, line_fromList_api] of lines_fromWrap_api.entries())
      drawText(
        line_fromList_api,
        positionX_fromInput_api,
        layout_fromState_api.top + index_fromList_api * lineHeight_fromInput_api,
        font_fromInput_api,
        size_fromInput_api,
        color_fromInput_api,
      )
    layout_fromState_api.top += lines_fromWrap_api.length * lineHeight_fromInput_api
    return lines_fromWrap_api.length
  }

  const hasComparison_fromReport_api =
    report_fromInput_api.type === 'Move-out' && report_fromInput_api.baselineDate !== null
  const title_fromReport_api = hasComparison_fromReport_api
    ? 'Move-in and move-out inspection'
    : `${report_fromInput_api.type} inspection`

  drawWrapped(
    title_fromReport_api,
    pageMargin_fromLayout_api,
    contentWidth_fromLayout_api,
    titleFont_fromEmbed_api,
    25,
    31,
  )
  layout_fromState_api.top += 8
  drawWrapped(
    report_fromInput_api.property,
    pageMargin_fromLayout_api,
    contentWidth_fromLayout_api,
    boldFont_fromEmbed_api,
    12,
    15,
  )
  drawWrapped(
    `Unit ${report_fromInput_api.unit} · Tenancy ${report_fromInput_api.tenancy}`,
    pageMargin_fromLayout_api,
    contentWidth_fromLayout_api,
    bodyFont_fromEmbed_api,
    10,
    14,
    secondary_fromPalette_api,
  )
  layout_fromState_api.top += 9
  if (hasComparison_fromReport_api)
    drawWrapped(
      `Move-in · ${report_fromInput_api.baselineDate ?? 'Date not available'}     Move-out · ${report_fromInput_api.date}`,
      pageMargin_fromLayout_api,
      contentWidth_fromLayout_api,
      bodyFont_fromEmbed_api,
      10,
      14,
    )
  else
    drawWrapped(
      `${report_fromInput_api.type} · ${report_fromInput_api.date}`,
      pageMargin_fromLayout_api,
      contentWidth_fromLayout_api,
      bodyFont_fromEmbed_api,
      10,
      14,
    )
  layout_fromState_api.top += 8
  drawRule(layout_fromState_api.top)
  layout_fromState_api.top += 14

  if (hasComparison_fromReport_api) {
    ensureSpace(46)
    for (const [
      index_fromList_api,
      status_fromList_api,
    ] of comparisonStatuses_fromDomain_api.entries()) {
      const cellWidth_fromLayout_api =
        contentWidth_fromLayout_api / comparisonStatuses_fromDomain_api.length
      const cellX_fromLayout_api =
        pageMargin_fromLayout_api + index_fromList_api * cellWidth_fromLayout_api
      drawText(
        String(report_fromInput_api.counts[status_fromList_api]),
        cellX_fromLayout_api,
        layout_fromState_api.top,
        boldFont_fromEmbed_api,
        15,
      )
      drawText(
        status_fromList_api,
        cellX_fromLayout_api,
        layout_fromState_api.top + 20,
        bodyFont_fromEmbed_api,
        8.5,
        secondary_fromPalette_api,
      )
    }
    layout_fromState_api.top += 42
    drawRule(layout_fromState_api.top)
    layout_fromState_api.top += 13

    const worseItems_fromReport_api = report_fromInput_api.items.filter(
      (item_fromList_api) => item_fromList_api.change === 'Worse',
    )
    drawWrapped(
      'Deteriorated items',
      pageMargin_fromLayout_api,
      contentWidth_fromLayout_api,
      titleFont_fromEmbed_api,
      15,
      19,
    )
    layout_fromState_api.top += 5
    if (!worseItems_fromReport_api.length) {
      drawWrapped(
        'No items were rated worse.',
        pageMargin_fromLayout_api,
        contentWidth_fromLayout_api,
        bodyFont_fromEmbed_api,
        9.5,
        13,
        secondary_fromPalette_api,
      )
      layout_fromState_api.top += 7
    } else {
      const tableColumns_fromLayout_api = [92, 162, 116, 146] as const
      const tableLabels_fromLayout_api = [
        'Room',
        'Item',
        'Change',
        'Manager label',
      ] as const
      function drawTableHeader(): void {
        ensureSpace(25)
        layout_fromState_api.page.drawRectangle({
          x: pageMargin_fromLayout_api,
          y: pageHeight_fromLayout_api - layout_fromState_api.top - 22,
          width: contentWidth_fromLayout_api,
          height: 22,
          color: wash_fromPalette_api,
        })
        let columnX_fromLayout_api = pageMargin_fromLayout_api + 6
        for (const [
          index_fromList_api,
          label_fromList_api,
        ] of tableLabels_fromLayout_api.entries()) {
          drawText(
            label_fromList_api,
            columnX_fromLayout_api,
            layout_fromState_api.top + 6,
            boldFont_fromEmbed_api,
            8,
          )
          columnX_fromLayout_api += tableColumns_fromLayout_api[index_fromList_api] ?? 0
        }
        layout_fromState_api.top += 22
      }
      drawTableHeader()
      for (const item_fromList_api of worseItems_fromReport_api) {
        const cellTexts_fromItem_api = [
          item_fromList_api.room,
          item_fromList_api.name,
          [item_fromList_api.change, item_fromList_api.ratingChange]
            .filter(Boolean)
            .join(' · '),
          item_fromList_api.approved ?? 'No decision recorded',
        ]
        const cellLines_fromItem_api = cellTexts_fromItem_api.map(
          (text_fromCell_api, index_fromCell_api) =>
            wrapText(
              text_fromCell_api,
              bodyFont_fromEmbed_api,
              8.5,
              (tableColumns_fromLayout_api[index_fromCell_api] ?? 0) - 10,
            ),
        )
        const rowHeight_fromItem_api =
          Math.max(
            ...cellLines_fromItem_api.map(
              (lines_fromCell_api) => lines_fromCell_api.length,
            ),
          ) *
            11 +
          10
        if (ensureSpace(rowHeight_fromItem_api + 1)) drawTableHeader()
        let columnX_fromLayout_api = pageMargin_fromLayout_api + 6
        for (const [
          index_fromCell_api,
          lines_fromCell_api,
        ] of cellLines_fromItem_api.entries()) {
          for (const [
            index_fromLine_api,
            line_fromList_api,
          ] of lines_fromCell_api.entries())
            drawText(
              line_fromList_api,
              columnX_fromLayout_api,
              layout_fromState_api.top + 5 + index_fromLine_api * 11,
              bodyFont_fromEmbed_api,
              8.5,
            )
          columnX_fromLayout_api += tableColumns_fromLayout_api[index_fromCell_api] ?? 0
        }
        layout_fromState_api.top += rowHeight_fromItem_api
        drawRule(layout_fromState_api.top)
        layout_fromState_api.top += 1
      }
    }
    layout_fromState_api.top += 12
  }

  const columnWidth_fromLayout_api = hasComparison_fromReport_api
    ? (contentWidth_fromLayout_api - 18) / 2
    : contentWidth_fromLayout_api
  function columnLines(side_fromItem_api: ReportSide) {
    return [
      ...wrapText(
        side_fromItem_api.condition,
        boldFont_fromEmbed_api,
        10.5,
        columnWidth_fromLayout_api,
      ).map((text_fromLine_api) => ({
        text: text_fromLine_api,
        font: boldFont_fromEmbed_api,
      })),
      ...side_fromItem_api.notes.flatMap((note_fromItem_api) =>
        wrapText(
          note_fromItem_api,
          bodyFont_fromEmbed_api,
          10.5,
          columnWidth_fromLayout_api,
        ).map((text_fromLine_api) => ({
          text: text_fromLine_api,
          font: bodyFont_fromEmbed_api,
        })),
      ),
    ]
  }
  let room_fromList_api = ''
  for (const item_fromList_api of report_fromInput_api.items) {
    const columns_fromItem_api = [
      ...(item_fromList_api.previous
        ? [
            {
              side: item_fromList_api.previous,
              label: 'Move-in',
              date: report_fromInput_api.baselineDate,
            },
          ]
        : []),
      {
        side: item_fromList_api.current,
        label: report_fromInput_api.type,
        date: report_fromInput_api.date,
      },
    ].map((column_fromItem_api, index_fromList_api) => ({
      ...column_fromItem_api,
      left:
        pageMargin_fromLayout_api +
        index_fromList_api * (columnWidth_fromLayout_api + 18),
      lines: columnLines(column_fromItem_api.side),
    }))
    const height_fromLines_api = Math.max(
      ...columns_fromItem_api.map(
        (column_fromList_api) => column_fromList_api.lines.length,
      ),
    )
    const pairs_fromItem_api = Math.max(
      ...columns_fromItem_api.map(
        (column_fromList_api) => column_fromList_api.side.photos.length,
      ),
    )
    const age_fromItem_api = item_fromList_api.age
      ? '   ·   Age at move-in  ' + item_fromList_api.age
      : ''
    const name_fromItem_api =
      String(item_fromList_api.id).padStart(2, '0') + '   ' + item_fromList_api.name
    const heading_fromItem_api = wrapText(
      name_fromItem_api + age_fromItem_api,
      boldFont_fromEmbed_api,
      11,
      contentWidth_fromLayout_api,
    )
    const roomChanged_fromList_api = item_fromList_api.room !== room_fromList_api
    const itemHeight_fromLayout_api =
      heading_fromItem_api.length * 15 +
      28 +
      height_fromLines_api * 14 +
      (hasComparison_fromReport_api ? 21 : 0) +
      (pairs_fromItem_api ? 186 : 18)
    const newPage_fromItem_api = ensureSpace(
      Math.min(636, itemHeight_fromLayout_api) + (roomChanged_fromList_api ? 32 : 0),
    )
    if (roomChanged_fromList_api || newPage_fromItem_api) {
      room_fromList_api = item_fromList_api.room
      drawWrapped(
        room_fromList_api,
        pageMargin_fromLayout_api,
        contentWidth_fromLayout_api,
        titleFont_fromEmbed_api,
        19,
        25,
      )
      layout_fromState_api.top += 7
    }
    function continueItem() {
      addPage()
      drawWrapped(
        item_fromList_api.room + '  /  ' + name_fromItem_api + '  (continued)',
        pageMargin_fromLayout_api,
        contentWidth_fromLayout_api,
        boldFont_fromEmbed_api,
        11,
        15,
      )
      layout_fromState_api.top += 8
    }
    function captions() {
      for (const column_fromList_api of columns_fromItem_api) {
        drawText(
          column_fromList_api.label + ' · ' + (column_fromList_api.date ?? ''),
          column_fromList_api.left,
          layout_fromState_api.top,
          bodyFont_fromEmbed_api,
          9,
          secondary_fromPalette_api,
        )
      }
      layout_fromState_api.top += 15
    }
    for (const line_fromHeading_api of heading_fromItem_api) {
      drawText(
        line_fromHeading_api,
        pageMargin_fromLayout_api,
        layout_fromState_api.top,
        boldFont_fromEmbed_api,
        11,
      )
      layout_fromState_api.top += 15
    }
    layout_fromState_api.top += 5
    captions()
    for (
      let index_fromLine_api = 0;
      index_fromLine_api < height_fromLines_api;
      index_fromLine_api++
    ) {
      if (layout_fromState_api.top + 14 > contentBottom_fromLayout_api) {
        continueItem()
        captions()
      }
      for (const column_fromList_api of columns_fromItem_api) {
        const line_fromList_api = column_fromList_api.lines[index_fromLine_api]
        if (line_fromList_api)
          drawText(
            line_fromList_api.text,
            column_fromList_api.left,
            layout_fromState_api.top,
            line_fromList_api.font,
            10.5,
          )
      }
      layout_fromState_api.top += 14
    }
    if (layout_fromState_api.top + 48 > contentBottom_fromLayout_api) continueItem()
    if (hasComparison_fromReport_api) {
      layout_fromState_api.top += 5
      const change_fromItem_api =
        'Change   ' +
        item_fromList_api.change +
        (item_fromList_api.approved
          ? '      ·      Manager decision   ' + item_fromList_api.approved
          : '')
      drawText(
        change_fromItem_api,
        pageMargin_fromLayout_api,
        layout_fromState_api.top,
        boldFont_fromEmbed_api,
        10,
      )
      layout_fromState_api.top += 16
    }
    for (
      let pair_fromList_api = 0;
      pair_fromList_api < Math.max(1, pairs_fromItem_api);
      pair_fromList_api++
    ) {
      if (pairs_fromItem_api) {
        if (layout_fromState_api.top + 180 > contentBottom_fromLayout_api) continueItem()
        layout_fromState_api.top += 6
        captions()
      }
      let previous_fromPhoto_api: Uint8Array | undefined
      for (const column_fromList_api of columns_fromItem_api) {
        const url_fromSlot_api = column_fromList_api.side.photos[pair_fromList_api]
        if (!url_fromSlot_api) {
          drawText(
            'No ' +
              (pair_fromList_api ? 'additional ' : '') +
              column_fromList_api.label.toLowerCase() +
              ' photo',
            column_fromList_api.left,
            layout_fromState_api.top,
            bodyFont_fromEmbed_api,
            9,
            secondary_fromPalette_api,
          )
          continue
        }
        try {
          const bytes_fromPhoto_api = await loadPhoto_fromDependency_api(url_fromSlot_api)
          if (
            previous_fromPhoto_api?.length === bytes_fromPhoto_api.length &&
            previous_fromPhoto_api.every(
              (byte_fromList_api, index_fromList_api) =>
                byte_fromList_api === bytes_fromPhoto_api[index_fromList_api],
            )
          ) {
            drawText(
              'No distinct move-out photo',
              column_fromList_api.left,
              layout_fromState_api.top,
              bodyFont_fromEmbed_api,
              9,
              secondary_fromPalette_api,
            )
            continue
          }
          previous_fromPhoto_api = bytes_fromPhoto_api
          const photo_fromFile_api =
            await document_fromCreate_api.embedJpg(bytes_fromPhoto_api)
          const size_fromPhoto_api = photo_fromFile_api.scaleToFit(
            columnWidth_fromLayout_api,
            150,
          )
          layout_fromState_api.page.drawImage(photo_fromFile_api, {
            x:
              column_fromList_api.left +
              (columnWidth_fromLayout_api - size_fromPhoto_api.width) / 2,
            y:
              pageHeight_fromLayout_api -
              layout_fromState_api.top -
              size_fromPhoto_api.height,
            ...size_fromPhoto_api,
          })
        } catch {
          throw Error(
            item_fromList_api.room +
              ' · ' +
              item_fromList_api.name +
              ' · Could not load a ' +
              column_fromList_api.label.toLowerCase() +
              ' photo. Check the file and retry.',
          )
        }
      }
      layout_fromState_api.top += pairs_fromItem_api ? 156 : 15
    }
    layout_fromState_api.top += 5
    if (layout_fromState_api.top <= contentBottom_fromLayout_api)
      drawRule(layout_fromState_api.top)
    layout_fromState_api.top += 13
  }

  if (report_fromInput_api.notes.length) {
    ensureSpace(48)
    drawWrapped(
      'Closing notes',
      pageMargin_fromLayout_api,
      contentWidth_fromLayout_api,
      titleFont_fromEmbed_api,
      18,
      26,
    )
    for (const note_fromList_api of report_fromInput_api.notes) {
      for (const line_fromList_api of wrapText(
        note_fromList_api,
        bodyFont_fromEmbed_api,
        11,
        contentWidth_fromLayout_api,
      )) {
        ensureSpace(15)
        drawText(
          line_fromList_api,
          pageMargin_fromLayout_api,
          layout_fromState_api.top,
          bodyFont_fromEmbed_api,
          11,
        )
        layout_fromState_api.top += 15
      }
      layout_fromState_api.top += 6
    }
  }
  const pages_fromDocument_api = document_fromCreate_api.getPages()
  for (const [
    index_fromList_api,
    page_fromList_api,
  ] of pages_fromDocument_api.entries()) {
    const footer_fromLayout_api = {
      font: bodyFont_fromEmbed_api,
      size: 9,
      color: secondary_fromPalette_api,
      y: 26,
    }
    page_fromList_api.drawLine({
      start: { x: pageMargin_fromLayout_api, y: 41 },
      end: { x: pageWidth_fromLayout_api - pageMargin_fromLayout_api, y: 41 },
      thickness: 0.7,
      color: rule_fromPalette_api,
    })
    page_fromList_api.drawText(
      'Unit ' + report_fromInput_api.unit + '   ·   ' + report_fromInput_api.tenancy,
      { ...footer_fromLayout_api, x: pageMargin_fromLayout_api },
    )
    const number_fromLayout_api =
      String(index_fromList_api + 1) + ' / ' + String(pages_fromDocument_api.length)
    page_fromList_api.drawText(number_fromLayout_api, {
      ...footer_fromLayout_api,
      x:
        pageWidth_fromLayout_api -
        pageMargin_fromLayout_api -
        bodyFont_fromEmbed_api.widthOfTextAtSize(number_fromLayout_api, 9),
    })
  }
  return document_fromCreate_api.save()
}
