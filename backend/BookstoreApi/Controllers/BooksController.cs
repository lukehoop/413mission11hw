using BookstoreApi.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookstoreApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BooksController : ControllerBase
{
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
            query = query.Where(b => b.Category == category);
        }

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
        var categories = await _db.Books
            .AsNoTracking()
            .Select(b => b.Category)
            .Distinct()
            .OrderBy(c => c)
            .ToListAsync();

        return Ok(categories);
    }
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

