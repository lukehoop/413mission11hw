import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'

const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:5141/api'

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
}

type BookForm = {
  title: string
  author: string
  publisher: string
  isbn: string
  classification: string
  category: string
  pageCount: number
  price: number
}

const emptyForm: BookForm = {
  title: '',
  author: '',
  publisher: '',
  isbn: '',
  classification: '',
  category: '',
  pageCount: 1,
  price: 0.01,
}

export default function AdminBooks() {
  // table data + ui state for loading/saving/errors
  const [books, setBooks] = useState<BookDto[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<BookForm>(emptyForm)

  const submitLabel = useMemo(() => (editingId ? 'Update Book' : 'Add Book'), [editingId])

  async function loadBooks() {
    // pull a big page so admin can manage many books quickly
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${API_BASE}/books?page=1&pageSize=200&sortBy=title&sortDir=asc`)
      if (!res.ok) throw new Error(`Could not load books (${res.status})`)
      const data: PagedResult<BookDto> = await res.json()
      setBooks(data.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error loading books')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // initial load when admin page opens
    void loadBooks()
  }, [])

  function startEdit(book: BookDto) {
    // copy selected row into the form for editing
    setEditingId(book.bookId)
    setForm({
      title: book.title,
      author: book.author,
      publisher: book.publisher,
      isbn: book.isbn,
      classification: book.classification,
      category: book.category,
      pageCount: book.pageCount,
      price: book.price,
    })
  }

  function cancelEdit() {
    // reset form back to "add new" mode
    setEditingId(null)
    setForm(emptyForm)
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    // one form handles both create and update
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const method = editingId ? 'PUT' : 'POST'
      const url = editingId ? `${API_BASE}/books/${editingId}` : `${API_BASE}/books`
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!res.ok) {
        const body = await res.text()
        throw new Error(body || `Request failed (${res.status})`)
      }
      await loadBooks()
      // clear form after a successful save
      cancelEdit()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown save error')
    } finally {
      setSaving(false)
    }
  }

  async function deleteBook(bookId: number) {
    // simple browser confirm before delete
    const confirmed = window.confirm('Delete this book?')
    if (!confirmed) return

    setSaving(true)
    setError(null)
    try {
      const res = await fetch(`${API_BASE}/books/${bookId}`, { method: 'DELETE' })
      if (!res.ok) throw new Error(`Delete failed (${res.status})`)
      if (editingId === bookId) {
        // if you deleted the row being edited, reset editor state
        cancelEdit()
      }
      await loadBooks()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown delete error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">Admin Books</h1>
        <a className="btn btn-outline-secondary" href="/">
          Back to Store
        </a>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <h2 className="h5">{submitLabel}</h2>
          <form onSubmit={handleSubmit}>
            <div className="row g-2">
              <div className="col-md-6">
                <input className="form-control" placeholder="Title" value={form.title} required onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
              </div>
              <div className="col-md-6">
                <input className="form-control" placeholder="Author" value={form.author} required onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))} />
              </div>
              <div className="col-md-6">
                <input className="form-control" placeholder="Publisher" value={form.publisher} required onChange={(e) => setForm((f) => ({ ...f, publisher: e.target.value }))} />
              </div>
              <div className="col-md-6">
                <input className="form-control" placeholder="ISBN" value={form.isbn} required onChange={(e) => setForm((f) => ({ ...f, isbn: e.target.value }))} />
              </div>
              <div className="col-md-6">
                <input className="form-control" placeholder="Classification" value={form.classification} required onChange={(e) => setForm((f) => ({ ...f, classification: e.target.value }))} />
              </div>
              <div className="col-md-6">
                <input className="form-control" placeholder="Category" value={form.category} required onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} />
              </div>
              <div className="col-md-6">
                <input className="form-control" type="number" min={1} step={1} placeholder="Page Count" value={form.pageCount} required onChange={(e) => setForm((f) => ({ ...f, pageCount: Number(e.target.value) }))} />
              </div>
              <div className="col-md-6">
                <input className="form-control" type="number" min={0.01} step={0.01} placeholder="Price" value={form.price} required onChange={(e) => setForm((f) => ({ ...f, price: Number(e.target.value) }))} />
              </div>
            </div>
            <div className="d-flex gap-2 mt-3">
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {submitLabel}
              </button>
              {editingId ? (
                <button className="btn btn-outline-secondary" type="button" onClick={cancelEdit} disabled={saving}>
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <h2 className="h5">Books in Database</h2>
          <div className="table-responsive">
            <table className="table table-striped align-middle">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Author</th>
                  <th>Category</th>
                  <th className="text-end">Price</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="text-center py-4">
                      Loading...
                    </td>
                  </tr>
                ) : books.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-4">
                      No books found.
                    </td>
                  </tr>
                ) : (
                  books.map((book) => (
                    <tr key={book.bookId}>
                      <td>{book.title}</td>
                      <td>{book.author}</td>
                      <td>{book.category}</td>
                      <td className="text-end">${book.price.toFixed(2)}</td>
                      <td className="text-end">
                        <div className="btn-group btn-group-sm">
                          <button className="btn btn-outline-primary" onClick={() => startEdit(book)} disabled={saving}>
                            Edit
                          </button>
                          <button className="btn btn-outline-danger" onClick={() => deleteBook(book.bookId)} disabled={saving}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
