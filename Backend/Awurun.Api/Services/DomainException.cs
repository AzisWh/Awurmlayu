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

public class TooManyRequestsException : Exception
{
    public TooManyRequestsException(string message = "Too many requests. Please try again later.") : base(message) { }
}

public class ServiceUnavailableException : Exception
{
    public ServiceUnavailableException(string message = "This service is temporarily busy. Please try again shortly.") : base(message) { }
}
