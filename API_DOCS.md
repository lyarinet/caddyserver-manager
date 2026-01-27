# API Documentation

Complete REST API reference for Caddy Manager backend with Caddy Admin API integration.

## Base URL

- **Development**: `http://localhost:4000`
- **Production**: `https://api.example.com`

## Server Management

### List Servers
```
GET /api/servers
```

**Response:**
```json
[
  {
    "id": "1",
    "name": "Production Server",
    "description": "Main production Caddy instance",
    "tags": ["prod", "main"],
    "apiUrl": "https://caddy.example.com",
    "apiPort": 2019,
    "apiPath": "/",
    "requiresAuth": true,
    "isActive": true,
    "status": "online",
    "type": "caddy",
    "lastContact": "2024-01-15T10:30:00Z",
    "createdAt": "2024-01-01T00:00:00Z"
  }
]
```

### Create Server
```
POST /api/servers
Content-Type: application/json
```

**Request Body:**
```json
{
  "name": "New Server",
  "description": "Description",
  "tags": ["tag1"],
  "apiUrl": "http://localhost",
  "apiPort": 2019,
  "requiresAuth": false,
  "isActive": true
}
```

**Response:** `201 Created`
```json
{
  "id": "2",
  "name": "New Server",
  ...
}
```

### Update Server
```
PUT /api/servers/:id
Content-Type: application/json
```

**Request Body:**
```json
{
  "name": "Updated Name",
  "tags": ["updated"]
}
```

**Response:** `200 OK`

### Delete Server
```
DELETE /api/servers/:id
```

**Response:** `204 No Content`

---

## Domain Management

### List Domains
```
GET /api/domains
```

**Response:**
```json
[
  {
    "id": "1",
    "host": "example.com",
    "upstream": "http://localhost:8080",
    "ssl": true,
    "type": "redirect",
    "status": "active",
    "createdAt": "2024-01-01T00:00:00Z"
  }
]
```

### Create Domain
```
POST /api/domains
Content-Type: application/json
```

**Request Body:**
```json
{
  "host": "example.com",
  "upstream": "http://localhost:8080",
  "ssl": true,
  "type": "proxy"
}
```

**Response:** `201 Created`

### Update Domain
```
PUT /api/domains/:id
Content-Type: application/json
```

**Request Body:**
```json
{
  "upstream": "http://localhost:8081"
}
```

### Toggle SSL
```
POST /api/domains/:id/toggle-ssl
```

**Response:** `200 OK`

### Delete Domain
```
DELETE /api/domains/:id
```

**Response:** `204 No Content`

---

## Configuration Management

### List Configurations
```
GET /api/configs
```

**Response:**
```json
[
  {
    "id": "1",
    "name": "Production Config",
    "description": "Main config",
    "version": "1.0.0",
    "tags": ["prod"],
    "content": {
      "global": { "admin": "localhost:2019" },
      "sites": [...]
    },
    "status": "active",
    "createdAt": "2024-01-01T00:00:00Z"
  }
]
```

### Create Configuration
```
POST /api/configs
Content-Type: application/json
```

**Request Body:**
```json
{
  "name": "New Config",
  "description": "Config description",
  "version": "1.0.0",
  "tags": ["test"],
  "content": {
    "sites": [...]
  }
}
```

**Response:** `201 Created`

### Delete Configuration
```
DELETE /api/configs/:id
```

**Response:** `204 No Content`

---

## Health & Status

### System Health
```
GET /api/health
```

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

### Caddy Health
```
GET /api/caddy/health
```

**Response:**
```json
{
  "status": "ok",
  "version": "v2.7.4",
  "config_loaded": true,
  "timestamp": "2024-01-15T10:30:00Z"
}
```

---

## Logs

### Get Logs
```
GET /api/logs
```

**Query Parameters:**
- `limit` (optional): Number of logs to return (default: 100)
- `offset` (optional): Offset for pagination (default: 0)

**Response:**
```json
[
  {
    "id": "1",
    "timestamp": "2024-01-15T10:30:00Z",
    "user": "admin",
    "action": "create_server",
    "details": {
      "serverId": "1",
      "name": "Production"
    }
  }
]
```

### Create Log Entry
```
POST /api/logs
Content-Type: application/json
```

**Request Body:**
```json
{
  "user": "admin",
  "action": "custom_action",
  "details": { "key": "value" }
}
```

**Response:** `201 Created`

---

## Caddy Admin API Integration

### Caddy Version
```
GET /api/caddy/version
```

**Response:**
```json
"v2.7.4"
```

### Caddy Metrics
```
GET /api/caddy/metrics
```

**Response:**
```json
{
  "http_requests_total": 12345,
  "http_connections_total": 567,
  "http_request_duration_seconds": {}
}
```

### Full Configuration
```
GET /api/caddy/config/full
```

**Response:** Complete Caddy JSON configuration

### Certificates
```
GET /api/caddy/certificates
```

**Response:**
```json
[
  {
    "issuer": "acme",
    "subjects": ["example.com"],
    "key_type": "rsa4096"
  }
]
```

### TLS Automation Policies
```
GET /api/caddy/tls/automation
```

**Response:**
```json
{
  "policies": [
    {
      "subjects": ["example.com"],
      "issuers": [{ "module": "acme" }]
    }
  ]
}
```

### Create TLS Policy
```
POST /api/caddy/tls/automation
Content-Type: application/json
```

**Request Body:**
```json
{
  "subjects": ["example.com", "*.example.com"],
  "issuer": "acme"
}
```

**Response:** `201 Created`

### HTTP Routes
```
GET /api/caddy/routes
```

**Response:**
```json
[
  {
    "match": [{ "host": ["example.com"] }],
    "handle": [
      {
        "handler": "reverse_proxy",
        "upstreams": [{ "dial": "localhost:8080" }]
      }
    ]
  }
]
```

### Create Route
```
POST /api/caddy/routes
Content-Type: application/json
```

**Request Body:**
```json
{
  "match": [{ "host": ["newhost.com"] }],
  "handle": [
    {
      "handler": "reverse_proxy",
      "upstreams": [{ "dial": "localhost:9000" }]
    }
  ]
}
```

**Response:** `201 Created`

### Available Plugins
```
GET /api/caddy/plugins
```

**Response:**
```json
{
  "http_handlers": [
    "reverse_proxy",
    "static_response",
    "file_server",
    "rewrite",
    "uri",
    "header",
    "encode"
  ],
  "http_matchers": [
    "host",
    "path",
    "method",
    "query",
    "header"
  ],
  "tls_issuers": [
    "acme",
    "internal"
  ]
}
```

### Logging Configuration
```
GET /api/caddy/logs
```

**Response:**
```json
{
  "logs": {
    "default": {
      "level": "INFO"
    }
  }
}
```

### Load Balancing Policies
```
GET /api/caddy/policies
```

**Response:**
```json
{
  "policies": [
    { "name": "random_choice", "description": "Random upstream selection" },
    { "name": "least_conn", "description": "Upstream with least connections" },
    { "name": "round_robin", "description": "Rotational selection (default)" },
    { "name": "least_request", "description": "Upstream with least requests" },
    { "name": "uri_hash", "description": "Consistent hash based on request URI" }
  ],
  "current_policy": "least_conn"
}
```

### Upstreams
```
GET /api/upstreams
```

**Response:**
```json
[
  {
    "upstream": "http://localhost:8001",
    "domain_count": 3
  }
]
```

---

## Caddy Configuration Adaptation

### Adapt Caddyfile to JSON
```
POST /api/caddy/adapt
Content-Type: application/json
```

**Request Body:**
```json
{
  "config_format": "caddyfile",
  "config": "localhost:80 {\n  reverse_proxy localhost:8080\n}"
}
```

**Response:**
```json
{
  "apps": {
    "http": {
      "servers": {
        "srv0": {
          "routes": [...]
        }
      }
    }
  }
}
```

---

## Error Responses

### 400 Bad Request
```json
{
  "error": "Invalid request",
  "details": "Field 'name' is required"
}
```

### 401 Unauthorized
```json
{
  "error": "Unauthorized",
  "details": "Authentication required"
}
```

### 404 Not Found
```json
{
  "error": "Not found",
  "details": "Resource with ID '999' does not exist"
}
```

### 500 Internal Server Error
```json
{
  "error": "Internal server error",
  "details": "Database connection failed"
}
```

### 503 Service Unavailable
```json
{
  "status": "error",
  "message": "Caddy is not responding",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

---

## HTTP Status Codes

| Code | Meaning |
|------|---------|
| 200 | OK - Request successful |
| 201 | Created - Resource created |
| 204 | No Content - Success with no response body |
| 400 | Bad Request - Invalid input |
| 401 | Unauthorized - Authentication required |
| 404 | Not Found - Resource doesn't exist |
| 409 | Conflict - Resource already exists |
| 500 | Internal Server Error - Server error |
| 503 | Service Unavailable - Caddy offline |

---

## Rate Limiting

Currently no rate limiting is enforced. For production deployments, consider adding:
- Per-IP rate limiting
- Per-user rate limiting
- API key quotas

---

## Authentication

To enable authentication on the Admin API:

```bash
caddy config set admin localhost:2019 --auth-required
```

Then provide credentials via HTTP Basic Auth or Bearer token.

---

## WebSocket Support

The reverse proxy supports WebSocket connections:

```
GET /ws/path HTTP/1.1
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: ...
```

Configure in Caddyfile:
```caddy
reverse_proxy localhost:8080 {
    websocket
}
```

---

## CORS Support

CORS headers can be configured via the `header` directive:

```caddy
header {
    Access-Control-Allow-Origin "https://example.com"
    Access-Control-Allow-Methods "GET, POST, PUT, DELETE"
    Access-Control-Allow-Headers "Content-Type"
}
```

---

## Pagination

List endpoints support pagination via query parameters:
- `limit` - Results per page (default: 100)
- `offset` - Number of results to skip (default: 0)

Example:
```
GET /api/servers?limit=10&offset=20
```

---

**Version:** 1.0.0  
**Last Updated:** 2024  
**Caddy Version:** 2.7.4+
