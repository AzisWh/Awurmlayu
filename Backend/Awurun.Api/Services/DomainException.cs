namespace Awurun.Api.Services;

public class DomainException : Exception
{
    public string Field { get; }

    public DomainException(string message, string field = "error") : base(message)
    {
        Field = field;
    }
}

public class ForbiddenException : Exception
{
    public ForbiddenException(string message = "You are not authorized to perform this action.") : base(message) { }
}

public class NotFoundException : Exception
{
    public NotFoundException(string message = "Resource not found.") : base(message) { }
}

public class UnauthorizedException : Exception
{
    public UnauthorizedException(string message = "Authentication required.") : base(message) { }
}
