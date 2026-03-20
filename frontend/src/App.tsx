import { useEffect, useMemo, useState } from 'react'

function App() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const [items, setItems] = useState<BookDto[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)

  const canPrev = page > 1
  const canNext = page < totalPages

  const queryString = useMemo(() => {
    const p = new URLSearchParams()
    p.set('page', String(page))
    p.set('pageSize', String(pageSize))
    p.set('sortBy', 'title')
    p.set('sortDir', sortDir)
    return p.toString()
  }, [page, pageSize, sortDir])

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`http://localhost:5141/api/books?${queryString}`)
        if (!res.ok) throw new Error(`Request failed: ${res.status}`)
        const data: PagedResult<BookDto> = await res.json()
        if (cancelled) return
        setItems(data.items)
        setTotalCount(data.totalCount)
        setTotalPages(data.totalPages)
        setPage(data.page)
      } catch (e) {
        if (cancelled) return
        setError(e instanceof Error ? e.message : 'Unknown error')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [queryString])

  function toggleSortDir() {
    setPage(1)
    setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
  }

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="h3 mb-1">Online Bookstore</h1>
          <div className="text-body-secondary">
            Showing {items.length} of {totalCount} books
          </div>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <div className="input-group">
            <span className="input-group-text">Per page</span>
            <select
              className="form-select"
              value={pageSize}
              onChange={(e) => {
                setPage(1)
                setPageSize(Number(e.target.value))
              }}
              style={{ maxWidth: 110 }}
            >
              {[5, 10, 15, 20].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <button className="btn btn-outline-primary" onClick={toggleSortDir}>
            Sort by title ({sortDir === 'asc' ? 'A→Z' : 'Z→A'})
          </button>
        </div>
      </div>

      {error ? (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      ) : null}

      <div className="table-responsive">
        <table className="table table-striped align-middle">
          <thead>
            <tr>
              <th style={{ whiteSpace: 'nowrap' }}>Title</th>
              <th style={{ whiteSpace: 'nowrap' }}>Author</th>
              <th style={{ whiteSpace: 'nowrap' }}>Publisher</th>
              <th style={{ whiteSpace: 'nowrap' }}>ISBN</th>
              <th style={{ whiteSpace: 'nowrap' }}>Classification</th>
              <th style={{ whiteSpace: 'nowrap' }}>Category</th>
              <th style={{ whiteSpace: 'nowrap' }} className="text-end">
                Pages
              </th>
              <th style={{ whiteSpace: 'nowrap' }} className="text-end">
                Price
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="text-center py-4">
                  Loading…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-4">
                  No books found.
                </td>
              </tr>
            ) : (
              items.map((b) => (
                <tr key={b.bookId}>
                  <td className="fw-semibold">{b.title}</td>
                  <td>{b.author}</td>
                  <td>{b.publisher}</td>
                  <td>{b.isbn}</td>
                  <td>{b.classification}</td>
                  <td>{b.category}</td>
                  <td className="text-end">{b.pageCount}</td>
                  <td className="text-end">${b.price.toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div className="text-body-secondary">
          Page {page} of {totalPages}
        </div>

        <div className="btn-group" role="group" aria-label="Pagination">
          <button
            className="btn btn-outline-secondary"
            disabled={!canPrev || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Prev
          </button>
          <button
            className="btn btn-outline-secondary"
            disabled={!canNext || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  )
}

export default App

type BookDto = {
  bookId: number
  title: string
  author: string
  publisher: string
  isbn: string
  classification: string
  category: string
  pageCount: number
  price: number
}

type PagedResult<T> = {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
  sortBy: string
  sortDir: 'asc' | 'desc'
}
