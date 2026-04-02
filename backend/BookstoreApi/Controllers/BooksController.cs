using BookstoreApi.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookstoreApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BooksController : ControllerBase
{
    // this is our db context so we can read/write books
    private readonly BookstoreContext _db;

    public BooksController(BookstoreContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<BookDto>>> GetBooks(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 5,
        [FromQuery] string sortBy = "title",
        [FromQuery] string sortDir = "asc",
        [FromQuery] string? category = null)
    {
        // keep paging values safe so the query does not break
        page = page < 1 ? 1 : page;
        pageSize = pageSize switch
        {
            < 1 => 5,
            > 100 => 100,
            _ => pageSize
        };

        IQueryable<Book> query = _db.Books.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(category))
        {
            // optional category filter for the storefront sidebar
            query = query.Where(b => b.Category == category);
        }

        // support sorting by title asc/desc from the ui
        var dirIsDesc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
        if (string.Equals(sortBy, "title", StringComparison.OrdinalIgnoreCase))
        {
            query = dirIsDesc ? query.OrderByDescending(b => b.Title) : query.OrderBy(b => b.Title);
        }
        else
        {
            query = query.OrderBy(b => b.BookId);
        }

        var totalCount = await query.CountAsync();
        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);
        if (totalPages < 1) totalPages = 1;
        if (page > totalPages) page = totalPages;

        // slice only the current page and shape to dto
        var items = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(b => new BookDto(
                b.BookId,
                b.Title,
                b.Author,
                b.Publisher,
                b.Isbn,
                b.Classification,
                b.Category,
                b.PageCount,
                b.Price))
            .ToListAsync();

        return Ok(new PagedResult<BookDto>(items, totalCount, page, pageSize, totalPages, sortBy, dirIsDesc ? "desc" : "asc"));
    }

    [HttpGet("categories")]
    public async Task<ActionResult<IReadOnlyList<string>>> GetCategories()
    {
        // category list powers the category buttons in the client
        var categories = await _db.Books
            .AsNoTracking()
            .Select(b => b.Category)
            .Distinct()
            .OrderBy(c => c)
            .ToListAsync();

        return Ok(categories);
    }

    [HttpPost]
    public async Task<ActionResult<BookDto>> CreateBook([FromBody] UpsertBookRequest request)
    {
        // model validation returns helpful 400 errors automatically
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        // map the request body into a new db entity
        var book = new Book
        {
            Title = request.Title.Trim(),
            Author = request.Author.Trim(),
            Publisher = request.Publisher.Trim(),
            Isbn = request.Isbn.Trim(),
            Classification = request.Classification.Trim(),
            Category = request.Category.Trim(),
            PageCount = request.PageCount,
            Price = request.Price
        };

        _db.Books.Add(book);
        await _db.SaveChangesAsync();

        // return created response with location of the new resource
        var dto = ToDto(book);
        return CreatedAtAction(nameof(GetBookById), new { id = book.BookId }, dto);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<BookDto>> GetBookById(int id)
    {
        // fetch one book by id for edit/detail workflows
        var book = await _db.Books.AsNoTracking().FirstOrDefaultAsync(b => b.BookId == id);
        if (book is null)
        {
            return NotFound();
        }

        return Ok(ToDto(book));
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<BookDto>> UpdateBook(int id, [FromBody] UpsertBookRequest request)
    {
        // validate incoming payload first
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        // load existing row so we can update it
        var book = await _db.Books.FirstOrDefaultAsync(b => b.BookId == id);
        if (book is null)
        {
            return NotFound();
        }

        // overwrite fields with latest values from admin form
        book.Title = request.Title.Trim();
        book.Author = request.Author.Trim();
        book.Publisher = request.Publisher.Trim();
        book.Isbn = request.Isbn.Trim();
        book.Classification = request.Classification.Trim();
        book.Category = request.Category.Trim();
        book.PageCount = request.PageCount;
        book.Price = request.Price;

        await _db.SaveChangesAsync();

        return Ok(ToDto(book));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteBook(int id)
    {
        // delete by id and return 404 if it does not exist
        var book = await _db.Books.FirstOrDefaultAsync(b => b.BookId == id);
        if (book is null)
        {
            return NotFound();
        }

        _db.Books.Remove(book);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    private static BookDto ToDto(Book b) =>
        // small helper so all responses use same shape
        new(
            b.BookId,
            b.Title,
            b.Author,
            b.Publisher,
            b.Isbn,
            b.Classification,
            b.Category,
            b.PageCount,
            b.Price);
}

public record BookDto(
    int BookId,
    string Title,
    string Author,
    string Publisher,
    string Isbn,
    string Classification,
    string Category,
    int PageCount,
    double Price);

public record PagedResult<T>(
    IReadOnlyList<T> Items,
    int TotalCount,
    int Page,
    int PageSize,
    int TotalPages,
    string SortBy,
    string SortDir);

public class UpsertBookRequest
{
    // required strings so admin cannot save empty values
    [System.ComponentModel.DataAnnotations.Required]
    public string Title { get; set; } = string.Empty;

    [System.ComponentModel.DataAnnotations.Required]
    public string Author { get; set; } = string.Empty;

    [System.ComponentModel.DataAnnotations.Required]
    public string Publisher { get; set; } = string.Empty;

    [System.ComponentModel.DataAnnotations.Required]
    public string Isbn { get; set; } = string.Empty;

    [System.ComponentModel.DataAnnotations.Required]
    public string Classification { get; set; } = string.Empty;

    [System.ComponentModel.DataAnnotations.Required]
    public string Category { get; set; } = string.Empty;

    [System.ComponentModel.DataAnnotations.Range(1, int.MaxValue)]
    public int PageCount { get; set; }

    // keep price positive
    [System.ComponentModel.DataAnnotations.Range(0.01, double.MaxValue)]
    public double Price { get; set; }
}

