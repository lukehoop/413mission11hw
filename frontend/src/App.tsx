import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:5141/api'
// session storage keys so cart/browse state survives refreshes
const CART_STORAGE_KEY = 'bookstore.cart'
const BROWSE_STORAGE_KEY = 'bookstore.browse'

function App() {
  const [loading, setLoading] = useState(false)
  const [categoryLoading, setCategoryLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [categoryError, setCategoryError] = useState<string | null>(null)

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [view, setView] = useState<'shopping' | 'cart'>('shopping')

  const [items, setItems] = useState<BookDto[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [cart, setCart] = useState<CartItem[]>([])

  useEffect(() => {
    // restore cart and browse settings when app loads
    const savedCart = sessionStorage.getItem(CART_STORAGE_KEY)
    if (savedCart) {
      try {
        const parsed: CartItem[] = JSON.parse(savedCart)
        if (Array.isArray(parsed)) setCart(parsed)
      } catch {
        sessionStorage.removeItem(CART_STORAGE_KEY)
      }
    }

    const savedBrowse = sessionStorage.getItem(BROWSE_STORAGE_KEY)
    if (savedBrowse) {
      try {
        const parsed: BrowseState = JSON.parse(savedBrowse)
        setPage(parsed.page ?? 1)
        setPageSize(parsed.pageSize ?? 5)
        setSortDir(parsed.sortDir ?? 'asc')
        setSelectedCategory(parsed.selectedCategory ?? 'All')
      } catch {
        sessionStorage.removeItem(BROWSE_STORAGE_KEY)
      }
    }
  }, [])

  useEffect(() => {
    // save cart every time it changes
    sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
  }, [cart])

  useEffect(() => {
    // save paging/filter/sort choices so user can come back where they left off
    const browseState: BrowseState = { page, pageSize, sortDir, selectedCategory }
    sessionStorage.setItem(BROWSE_STORAGE_KEY, JSON.stringify(browseState))
  }, [page, pageSize, sortDir, selectedCategory])

  useEffect(() => {
    let cancelled = false
    async function loadCategories() {
      // load categories for left sidebar filter buttons
      setCategoryLoading(true)
      setCategoryError(null)
      try {
        const res = await fetch(`${API_BASE}/books/categories`)
        if (!res.ok) throw new Error(`Request failed: ${res.status}`)
        const data: string[] = await res.json()
        if (cancelled) return
        setCategories(data)
      } catch (e) {
        if (cancelled) return
        setCategoryError(e instanceof Error ? e.message : 'Could not load categories')
      } finally {
        if (!cancelled) setCategoryLoading(false)
      }
    }
    void loadCategories()
    return () => {
      cancelled = true
    }
  }, [])

  const queryString = useMemo(() => {
    // build server query from ui state
    const p = new URLSearchParams()
    p.set('page', String(page))
    p.set('pageSize', String(pageSize))
    p.set('sortBy', 'title')
    p.set('sortDir', sortDir)
    if (selectedCategory !== 'All') {
      p.set('category', selectedCategory)
    }
    return p.toString()
  }, [page, pageSize, sortDir, selectedCategory])

  useEffect(() => {
    let cancelled = false
    async function loadBooks() {
      // get the current page of books from the api
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`${API_BASE}/books?${queryString}`)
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
    void loadBooks()
    return () => {
      cancelled = true
    }
  }, [queryString])

  const canPrev = page > 1
  const canNext = page < totalPages
  const cartItemCount = cart.reduce((sum, c) => sum + c.quantity, 0)
  const cartSubtotal = cart.reduce((sum, c) => sum + c.quantity * c.price, 0)

  function toggleSortDir() {
    // flip between a-z and z-a
    setPage(1)
    setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
  }

  function addToCart(book: BookDto) {
    // add line item or bump quantity if already in cart
    setCart((current) => {
      const existing = current.find((c) => c.bookId === book.bookId)
      if (existing) {
        return current.map((c) =>
          c.bookId === book.bookId ? { ...c, quantity: c.quantity + 1 } : c,
        )
      }
      return [...current, { bookId: book.bookId, title: book.title, price: book.price, quantity: 1 }]
    })
    setView('cart')
  }

  function updateCartQuantity(bookId: number, quantity: number) {
    // remove line if quantity goes to zero
    if (quantity <= 0) {
      setCart((current) => current.filter((c) => c.bookId !== bookId))
      return
    }
    setCart((current) =>
      current.map((c) => (c.bookId === bookId ? { ...c, quantity } : c)),
    )
  }

  function continueShopping() {
    // switch back to the product list from cart view
    setView('shopping')
  }

  return (
    <div className="container py-4">
      <div className="row g-3">
        <aside className="col-12 col-lg-3">
          <div className="card sticky-lg-top border-0 shadow-sm category-panel">
            <div className="card-body">
              <h2 className="h5 mb-3">Categories</h2>
              {categoryError ? <div className="alert alert-warning p-2">{categoryError}</div> : null}
              <div className="list-group">
                <button
                  className={`list-group-item list-group-item-action ${selectedCategory === 'All' ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedCategory('All')
                    setPage(1)
                  }}
                  disabled={categoryLoading}
                >
                  All
                </button>
                {categories.map((c) => (
                  <button
                    key={c}
                    className={`list-group-item list-group-item-action ${selectedCategory === c ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedCategory(c)
                      setPage(1)
                    }}
                    disabled={categoryLoading}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        <main className="col-12 col-lg-9">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <div>
              <h1 className="h3 mb-1">Online Bookstore</h1>
              <div className="text-body-secondary">
                Showing {items.length} of {totalCount} books
                {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}
              </div>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2">
              <a className="btn btn-outline-dark" href="/adminbooks">
                Admin Books
              </a>
              <span className="badge text-bg-dark rounded-pill">Cart: {cartItemCount} items</span>
              <button className="btn btn-outline-success" onClick={() => setView('cart')}>
                View Cart
              </button>
            </div>
          </div>

          <div className="card border-0 shadow-sm mb-3">
            <div className="card-body d-flex flex-wrap align-items-center gap-2">
              <div className="input-group" style={{ maxWidth: 180 }}>
                <span className="input-group-text">Per page</span>
                <select
                  className="form-select"
                  value={pageSize}
                  onChange={(e) => {
                    setPage(1)
                    setPageSize(Number(e.target.value))
                  }}
                >
                  {[5, 10, 15, 20].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <button className="btn btn-outline-primary" onClick={toggleSortDir}>
                Sort by title ({sortDir === 'asc' ? 'A-Z' : 'Z-A'})
              </button>
              <span className="ms-auto text-body-secondary">Page {page} of {totalPages}</span>
            </div>
          </div>

          {error ? (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          ) : null}

          {view === 'shopping' ? (
            <>
              <div className="table-responsive">
                <table className="table table-striped table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Title</th>
                      <th>Author</th>
                      <th>Category</th>
                      <th className="text-end">Pages</th>
                      <th className="text-end">Price</th>
                      <th className="text-end">Cart</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="text-center py-4">
                          Loading...
                        </td>
                      </tr>
                    ) : items.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-4">
                          No books found.
                        </td>
                      </tr>
                    ) : (
                      items.map((b) => (
                        <tr key={b.bookId}>
                          <td className="fw-semibold">{b.title}</td>
                          <td>{b.author}</td>
                          <td>{b.category}</td>
                          <td className="text-end">{b.pageCount}</td>
                          <td className="text-end">${b.price.toFixed(2)}</td>
                          <td className="text-end">
                            <button className="btn btn-sm btn-primary" onClick={() => addToCart(b)}>
                              Add to Cart
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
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

                <div className="alert alert-info mb-0 py-2 px-3" role="status">
                  Cart Summary: {cartItemCount} items | Total ${cartSubtotal.toFixed(2)}
                </div>
              </div>
            </>
          ) : (
            <div className="card border-0 shadow-sm">
              <div className="card-body">
                <h2 className="h4 mb-3">Shopping Cart</h2>
                {cart.length === 0 ? (
                  <p className="text-body-secondary">Your cart is empty.</p>
                ) : (
                  <div className="table-responsive">
                    <table className="table align-middle">
                      <thead>
                        <tr>
                          <th>Book</th>
                          <th className="text-end">Price</th>
                          <th className="text-end">Quantity</th>
                          <th className="text-end">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cart.map((line) => {
                          const lineSubtotal = line.quantity * line.price
                          return (
                            <tr key={line.bookId}>
                              <td>{line.title}</td>
                              <td className="text-end">${line.price.toFixed(2)}</td>
                              <td className="text-end">
                                <div className="btn-group btn-group-sm" role="group">
                                  <button
                                    className="btn btn-outline-secondary"
                                    onClick={() => updateCartQuantity(line.bookId, line.quantity - 1)}
                                  >
                                    -
                                  </button>
                                  <button className="btn btn-outline-secondary disabled">{line.quantity}</button>
                                  <button
                                    className="btn btn-outline-secondary"
                                    onClick={() => updateCartQuantity(line.bookId, line.quantity + 1)}
                                  >
                                    +
                                  </button>
                                </div>
                              </td>
                              <td className="text-end">${lineSubtotal.toFixed(2)}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                      <tfoot>
                        <tr>
                          <th colSpan={3} className="text-end">
                            Total
                          </th>
                          <th className="text-end">${cartSubtotal.toFixed(2)}</th>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}

                <div className="d-flex justify-content-end">
                  <button className="btn btn-primary" onClick={continueShopping}>
                    Continue Shopping
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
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

type CartItem = {
  bookId: number
  title: string
  price: number
  quantity: number
}

type BrowseState = {
  page: number
  pageSize: number
  sortDir: 'asc' | 'desc'
  selectedCategory: string
}
