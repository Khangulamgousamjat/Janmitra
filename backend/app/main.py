import logging
import uuid

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.v1.router import api_v1_router
from app.core.config import get_settings
from app.core.envelope import make_error_response
from app.core.errors import AppError, ErrorCode
from app.core.logging import configure_logging
from app.core.middleware import CorrelationAndSecurityMiddleware
from app.core.rate_limit import RateLimitMiddleware
from app.core.waf import WafMiddleware

logger = logging.getLogger("janmitra.app")


def _correlation_id(request: Request) -> str:
    return getattr(request.state, "correlation_id", str(uuid.uuid4()))


def create_app() -> FastAPI:
    configure_logging()
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        docs_url="/docs" if settings.app_env != "production" else None,
        redoc_url="/redoc" if settings.app_env != "production" else None,
    )

    # Starlette executes middleware in LIFO order:
    # CORSMiddleware (1st, wraps 403/429!) -> CorrelationAndSecurityMiddleware (2nd)
    # -> WafMiddleware (3rd) -> RateLimitMiddleware (4th) -> Route handler
    app.add_middleware(RateLimitMiddleware)
    app.add_middleware(WafMiddleware)
    app.add_middleware(CorrelationAndSecurityMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=[
            "Content-Type",
            "Authorization",
            "Accept-Language",
            "X-Correlation-ID",
            "X-CSRF-Token",
            "Idempotency-Key",
            "X-Guest-Draft-Token",
            "X-Requested-With",
            "X-Client-Type",
            "X-Captcha-Token",
        ],
        expose_headers=[
            "X-Correlation-ID",
            "Retry-After",
            "X-RateLimit-Limit",
            "X-RateLimit-Remaining",
            "X-WAF-Action",
        ],
    )

    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=make_error_response(
                message=exc.message,
                error_code=exc.error_code,
                correlation_id=_correlation_id(request),
                schema_version=settings.schema_version,
                data=exc.details or None,
            ),
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=make_error_response(
                message="Please review the highlighted fields and try again.",
                error_code=ErrorCode.VALIDATION_ERROR,
                correlation_id=_correlation_id(request),
                schema_version=settings.schema_version,
                data={"errors": [{"loc": e.get("loc"), "msg": e.get("msg")} for e in exc.errors()]},
            ),
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(
        request: Request,
        exc: StarletteHTTPException,
    ) -> JSONResponse:
        code_map = {
            401: ErrorCode.UNAUTHORIZED,
            403: ErrorCode.FORBIDDEN,
            404: ErrorCode.NOT_FOUND,
            409: ErrorCode.CONFLICT,
            413: ErrorCode.FILE_TOO_LARGE,
            415: ErrorCode.UNSUPPORTED_MEDIA,
            429: ErrorCode.RATE_LIMIT,
        }
        return JSONResponse(
            status_code=exc.status_code,
            content=make_error_response(
                message=str(exc.detail) if exc.detail else "Request could not be completed.",
                error_code=code_map.get(exc.status_code, ErrorCode.UNEXPECTED_INTERNAL_FAILURE),
                correlation_id=_correlation_id(request),
                schema_version=settings.schema_version,
            ),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        cid = _correlation_id(request)
        logger.exception("unhandled_exception", extra={"correlation_id": cid})
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=make_error_response(
                message="Something went wrong on our side. Your draft is safe — please retry.",
                error_code=ErrorCode.UNEXPECTED_INTERNAL_FAILURE,
                correlation_id=cid,
                schema_version=settings.schema_version,
            ),
        )

    app.include_router(api_v1_router)
    return app


app = create_app()
