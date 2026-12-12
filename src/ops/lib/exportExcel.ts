/**
 * Zero-dependency Excel (.xls SpreadsheetML XML) exporter for moksha-admin-v1.
 * Generates a UTF-8 Excel-compatible XML workbook that opens natively in
 * Microsoft Excel, LibreOffice Calc, Google Sheets, and macOS Numbers.
 */

function escapeXml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31) || "Data";
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "export";
}

export function buildExcelXml({
  sheetName = "Data",
  headers,
  rows,
}: {
  sheetName?: string;
  headers: readonly string[];
  rows: readonly (readonly (string | number | boolean | null | undefined)[])[];
}): string {
  const safeSheet = escapeXml(sanitizeSheetName(sheetName));
  const headerCells = headers
    .map((h) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join("");
  const bodyRows = rows
    .map((row) => {
      const cells = row
        .map((cell) => `<Cell><Data ss:Type="String">${escapeXml(cell)}</Data></Cell>`)
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("\n      ");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Header">
      <Font ss:Bold="1" ss:Color="#0B0C36"/>
      <Interior ss:Color="#E2E9F4" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="${safeSheet}">
    <Table>
      <Row>${headerCells}</Row>
      ${bodyRows}
    </Table>
  </Worksheet>
</Workbook>`;
}

export function exportToExcel({
  filename,
  sheetName,
  headers,
  rows,
}: {
  filename: string;
  sheetName?: string;
  headers: readonly string[];
  rows: readonly (readonly (string | number | boolean | null | undefined)[])[];
}) {
  if (typeof window === "undefined") return;
  const xml = buildExcelXml({ sheetName, headers, rows });
  const blob = new Blob(["\uFEFF", xml], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${sanitizeFilename(filename)}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function extractFormEntries(container: HTMLElement): [string, string][] {
  const entries: [string, string][] = [];
  const elements =
    container instanceof HTMLFormElement
      ? Array.from(container.elements)
      : Array.from(container.querySelectorAll("input, select, textarea"));
  let idx = 1;

  for (const el of elements) {
    if (
      !(el instanceof HTMLInputElement) &&
      !(el instanceof HTMLSelectElement) &&
      !(el instanceof HTMLTextAreaElement)
    ) {
      continue;
    }
    if (el instanceof HTMLInputElement && (el.type === "hidden" || el.type === "submit" || el.type === "button" || el.type === "reset")) {
      continue;
    }

    const labelEl =
      (el.id ? container.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null) ??
      el.closest("label");
    const rawLabel =
      el.getAttribute("aria-label") ||
      labelEl?.textContent?.replace(/\s+/g, " ").trim() ||
      el.getAttribute("placeholder") ||
      el.name ||
      `Field ${idx}`;
    idx++;

    let value = "";
    if (el instanceof HTMLInputElement) {
      if (el.type === "checkbox" || el.type === "radio") {
        if (el.type === "radio" && !el.checked) continue;
        value = el.checked ? el.value || "Yes" : "No";
      } else if (el.type === "file") {
        value = Array.from(el.files ?? [])
          .map((f) => f.name)
          .join(", ") || "No file selected";
      } else {
        value = el.value;
      }
    } else if (el instanceof HTMLSelectElement) {
      value = el.selectedOptions[0]?.text ?? el.value;
    } else {
      value = el.value;
    }

    entries.push([rawLabel, value]);
  }

  return entries;
}
