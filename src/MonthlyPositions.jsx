import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const CAGES = Array.from({ length: 12 }, (_, index) => `A${index + 1}`)
function monthParts(value) { const [year, month] = value.split('-').map(Number); return { year, month } }

export default function MonthlyPositions() {
  const [period, setPeriod] = useState(() => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}` })
  const [employees, setEmployees] = useState([])
  const [positions, setPositions] = useState({})
  const [original, setOriginal] = useState({})
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [copying, setCopying] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const { year, month } = monthParts(period)
  const now = new Date()
  const isCurrentPeriod = year === now.getFullYear() && month === now.getMonth() + 1

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true); setError(''); setSuccess('')
      const [{ data: employeeData, error: employeeError }, { data: positionData, error: positionError }] = await Promise.all([
        supabase.from('employees').select('id,kode_karyawan,nama,nomor_kandang,department_id,departments(nama_departemen),jobs(nama_job)').eq('aktif', true).order('nama'),
        supabase.from('employee_monthly_positions').select('employee_id,nomor_kandang').eq('tahun', year).eq('bulan', month),
      ])
      if (cancelled) return
      if (employeeError) { setError(employeeError.message || 'Gagal memuat master karyawan.'); setLoading(false); return }
      const eligible = (employeeData || []).filter((employee) => (employee.jobs?.nama_job || '').trim().toLocaleUpperCase() === 'KANDANG')
      const map = Object.fromEntries((positionData || []).map((row) => [String(row.employee_id), row.nomor_kandang || '']))
      if (positionError) setError('Tabel penempatan bulanan belum tersedia. Migration harus diterapkan sebelum menyimpan data.')
      setEmployees(eligible); setPositions(map); setOriginal(map); setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [period])

  const departments = useMemo(() => [...new Set(employees.map((employee) => employee.departments?.nama_departemen).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [employees])
  const filteredEmployees = useMemo(() => employees.filter((employee) => {
    const q = search.trim().toLowerCase()
    const matches = !q || [employee.nama, employee.kode_karyawan, employee.departments?.nama_departemen].filter(Boolean).some((value) => String(value).toLowerCase().includes(q))
    return matches && (!department || employee.departments?.nama_departemen === department)
  }), [employees, search, department])
  const dirtyIds = useMemo(() => employees.filter((employee) => (positions[String(employee.id)] || '') !== (original[String(employee.id)] || '')).map((employee) => employee.id), [employees, positions, original])
  const unsetCount = employees.filter((employee) => !positions[String(employee.id)]).length

  function updatePosition(employeeId, value) { setPositions((current) => ({ ...current, [String(employeeId)]: value })); setError(''); setSuccess('') }

  async function copyPreviousMonth() {
    if (!supabase || copying || loading) return
    const previous = new Date(year, month - 2, 1), previousYear = previous.getFullYear(), previousMonth = previous.getMonth() + 1
    setCopying(true); setError(''); setSuccess('')
    const { data, error: fetchError } = await supabase.from('employee_monthly_positions').select('employee_id,nomor_kandang').eq('tahun', previousYear).eq('bulan', previousMonth)
    if (fetchError) { setError(fetchError.message || 'Gagal mengambil penempatan bulan sebelumnya.'); setCopying(false); return }
    if (!data?.length) { setError(`Belum ada data penempatan ${MONTHS[previousMonth - 1]} ${previousYear} untuk disalin.`); setCopying(false); return }
    const previousMap = Object.fromEntries(data.map((row) => [String(row.employee_id), row.nomor_kandang || '']))
    const copiedKeys = employees.map((employee) => String(employee.id)).filter((key) => !positions[key] && previousMap[key])
    setPositions((current) => { const next = { ...current }; for (const key of copiedKeys) next[key] = previousMap[key]; return next })
    setSuccess(`Penempatan ${MONTHS[previousMonth - 1]} ${previousYear} disalin untuk ${copiedKeys.length} karyawan yang belum diatur. Data yang sudah ada tidak ditimpa.`)
    setCopying(false)
  }

  function fillFromCurrentMaster() {
    const filled = employees.filter((employee) => !positions[String(employee.id)] && employee.nomor_kandang).map((employee) => [String(employee.id), employee.nomor_kandang])
    setPositions((current) => ({ ...current, ...Object.fromEntries(filled) }))
    setSuccess('Kandang dari master saat ini diisi sebagai draft. Periksa kembali sebelum menyimpan.'); setError('')
  }

  async function saveChanges() {
    if (!supabase || saving || !dirtyIds.length) return
    setSaving(true); setError(''); setSuccess('')
    const payload = dirtyIds.map((employeeId) => ({ employee_id: employeeId, tahun: year, bulan: month, nomor_kandang: positions[String(employeeId)] || null }))
    const { error: saveError } = await supabase.from('employee_monthly_positions').upsert(payload, { onConflict: 'employee_id,tahun,bulan' })
    if (saveError) { setError(saveError.message || 'Gagal menyimpan penempatan bulanan.'); setSaving(false); return }
    setOriginal((current) => ({ ...current, ...Object.fromEntries(dirtyIds.map((id) => [String(id), positions[String(id)] || ''])) }))
    setSuccess(`${dirtyIds.length} perubahan penempatan berhasil disimpan untuk ${MONTHS[month - 1]} ${year}.`); setSaving(false)
  }

  return (
    <section className="card monthly-positions-card">
      <div className="title monthly-positions-title"><div><h2>Penempatan Karyawan Bulanan</h2><div className="meta">Kandang Karyawan JOB KANDANG · Perubahan bulan ini tidak mengubah bulan lain</div></div><div className="monthly-positions-summary">{employees.length} karyawan · {unsetCount} belum diatur</div></div>
      <div className="filters monthly-positions-filters">
        <div><label htmlFor="monthly-position-period">Bulan</label><input id="monthly-position-period" type="month" value={period} onChange={(event) => setPeriod(event.target.value)} /></div>
        <div><label htmlFor="monthly-position-search">Cari karyawan</label><input id="monthly-position-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nama atau kode..." /></div>
        <div><label htmlFor="monthly-position-department">Departemen</label><select id="monthly-position-department" value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">Semua departemen</option>{departments.map((name) => <option key={name} value={name}>{name}</option>)}</select></div>
      </div>
      <div className="monthly-positions-actions"><button type="button" className="secondary" onClick={copyPreviousMonth} disabled={loading || copying || saving}>{copying ? 'Menyalin...' : 'Salin bulan sebelumnya (isi yang kosong)'}</button>{isCurrentPeriod && <button type="button" className="secondary" onClick={fillFromCurrentMaster} disabled={loading || saving}>Isi draft dari master saat ini</button>}<button type="button" className="focus-toggle" onClick={saveChanges} disabled={loading || saving || dirtyIds.length === 0}>{saving ? 'Menyimpan...' : `Simpan ${dirtyIds.length} perubahan`}</button></div>
      {error && <div className="state error">{error}</div>}{success && <div className="monthly-position-success">{success}</div>}
      {loading ? <div className="state">Memuat penempatan bulanan...</div> : employees.length === 0 ? <div className="state">Tidak ditemukan karyawan aktif dengan JOB KANDANG.</div> : <div className="wrap monthly-positions-table-wrap"><table className="monthly-positions-table"><thead><tr><th>Kode</th><th>Nama Karyawan</th><th>Departemen</th><th>Kandang Bulan Ini</th><th>Status</th></tr></thead><tbody>{filteredEmployees.map((employee) => { const key = String(employee.id), value = positions[key] || '', changed = value !== (original[key] || ''); return <tr key={employee.id}><td>{employee.kode_karyawan || '—'}</td><td>{employee.nama}</td><td>{employee.departments?.nama_departemen || '—'}</td><td><select aria-label={`Kandang ${employee.nama}`} value={value} onChange={(event) => updatePosition(employee.id, event.target.value)}><option value="">Belum diatur</option>{CAGES.map((cage) => <option key={cage} value={cage}>{cage}</option>)}</select></td><td>{changed ? <span className="monthly-position-status pending">Belum disimpan</span> : value ? <span className="monthly-position-status saved">Tersimpan</span> : <span className="monthly-position-status unset">Belum diatur</span>}</td></tr>})}</tbody></table></div>}
      <div className="monthly-positions-note">Data bulan yang belum diatur tidak otomatis mengambil kandang master. Gunakan salin bulan sebelumnya atau, untuk bulan berjalan, isi draft dari master saat ini lalu periksa sebelum menyimpan.</div>
    </section>
  )
}
