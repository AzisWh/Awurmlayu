namespace Awurun.Api.DTOs;

public record ApiResponse<T>(
    bool Success,
    string Message,
    T? Data,
    IDictionary<string, string[]>? Errors = null
);

public record PaginationMeta(
    int CurrentPage,
    int PerPage,
    int Total,
    int LastPage
);

public record PaginatedResponse<T>(
    bool Success,
    string Message,
    IReadOnlyList<T> Data,
    PaginationMeta Meta
);

public static class ApiResult
{
    public static ApiResponse<T> Ok<T>(T data, string message = "Success.") =>
        new(true, message, data);

    public static ApiResponse<object?> OkMessage(string message) =>
        new(true, message, null);

    public static PaginatedResponse<T> Paginated<T>(
        IReadOnlyList<T> items,
        int page,
        int perPage,
        int total,
        string message = "Retrieved.")
    {
        var lastPage = Math.Max(1, (int)Math.Ceiling(total / (double)Math.Max(1, perPage)));
        return new PaginatedResponse<T>(
            true,
            message,
            items,
            new PaginationMeta(page, perPage, total, lastPage));
    }
}
