export type ParsedParticipantFile = {
  headers: string[]
  rows: string[][]
}

export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024
export const MAX_IMPORT_ROWS = 5000

function normalizeHeader(value: string) {
  return value
    .toLocaleLowerCase('vi-VN')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const fullNameHeaders = ['ho va ten', 'ho ten', 'full name', 'employee name', 'name']
const departmentHeaders = ['phong ban', 'department', 'don vi', 'bo phan']
const companyHeaders = ['cong ty', 'company', 'organization', 'don vi cong tac']

export function suggestColumn(headers: string[], field: 'full_name' | 'department' | 'company') {
  const aliases = field === 'full_name'
    ? fullNameHeaders
    : field === 'department'
      ? departmentHeaders
      : companyHeaders
  const normalizedHeaders = headers.map(normalizeHeader)
  const match = normalizedHeaders.findIndex((header) => aliases.includes(header))
  return match < 0 ? '' : String(match)
}

export async function parseParticipantFile(file: File): Promise<ParsedParticipantFile> {
  if (file.size > MAX_IMPORT_FILE_BYTES) throw new Error('Tệp vượt quá giới hạn 10 MB.')
  const extension = file.name.split('.').pop()?.toLocaleLowerCase()
  if (!extension || !['xlsx', 'xls', 'csv'].includes(extension)) {
    throw new Error('Chỉ nhận tệp .xlsx, .xls hoặc .csv.')
  }

  const XLSX = await import('xlsx')
  const workbook = XLSX.read(await file.arrayBuffer(), { cellDates: false })
  const firstSheetName = workbook.SheetNames[0]
  if (!firstSheetName) throw new Error('Tệp không có trang tính nào để đọc.')

  const sheet = workbook.Sheets[firstSheetName]
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
    blankrows: false,
  })
  if (matrix.length < 2) throw new Error('Tệp cần có hàng tiêu đề và ít nhất một dòng dữ liệu.')
  if (matrix.length - 1 > MAX_IMPORT_ROWS) throw new Error(`Mỗi lần nhập tối đa ${MAX_IMPORT_ROWS.toLocaleString('vi-VN')} dòng.`)

  const headers = (matrix[0] ?? []).map((cell) => String(cell ?? '').replace(/^\uFEFF/, '').trim())
  if (headers.every((header) => !header)) throw new Error('Không tìm thấy hàng tiêu đề cột.')

  return {
    headers,
    rows: matrix.slice(1).map((row) => row.map((cell) => String(cell ?? '').trim())),
  }
}

export function downloadParticipantTemplate() {
  const content = '\uFEFFHọ và tên,Phòng ban,Công ty\r\n'
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'mau-danh-sach-nguoi-tham-gia.csv'
  link.click()
  URL.revokeObjectURL(url)
}
