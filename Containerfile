ARG BUILD_VERSION="0.0.0"

# NODE STAGE
FROM node:lts AS node-builder

WORKDIR /build

COPY . ./

ARG BUILD_VERSION
ENV VERSION=${BUILD_VERSION}
RUN ./build.sh js


# GO STAGE
FROM golang:alpine AS go-builder

WORKDIR /build

COPY . ./

COPY --from=node-builder /build/css/* /build/css
COPY --from=node-builder /build/js/* /build/js

ARG BUILD_VERSION
ENV VERSION=${BUILD_VERSION}
RUN apk add --update gcc musl-dev sqlite-dev && \
    ./build.sh go


## Final image
FROM alpine:latest

RUN apk add --update sqlite

WORKDIR /app

ARG TARGETPLATFORM
COPY --from=go-builder /build/build/de /app/de

ENV PORT="8085"
ENV DATADIR="/data"
ENV DB_SEED="{}"

ENV GEO_BASE_JSON=
ENV ADMIN_USER=
ENV ADMIN_PASSWORD=

EXPOSE ${PORT}
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD ["/usr/bin/curl", "--fail", "--silent", "http://localhost:${PORT}/health"]

RUN mkdir -p "${DATADIR}"
CMD ["/app/de"]
