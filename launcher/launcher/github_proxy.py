"""启动器随 EXE 独立更新，切换到旧项目或 Node 不可用时也能查找 GitHub 代理。"""
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPException, HTTPSConnection
import json
from pathlib import Path
import ssl
from urllib import request
from urllib.parse import urlsplit

from PySide6.QtCore import QIODevice, QSaveFile


# 与 agent-core/src/services/githubTransport.js 共用工坊设置及常见 HTTP 端口。
_PORTS = (7890, 7897, 10809, 10808, 7891, 7892, 8080, 8888)


def _read(path: Path) -> str | None:
    try:
        url = json.loads(path.read_text(encoding="utf-8-sig")).get("proxyUrl")
        if isinstance(url, str):
            return url.strip()
    except (OSError, ValueError, AttributeError):
        pass
    return None


def _local_port(url: str | None) -> int | None:
    try:
        parsed = urlsplit(url or "")
        if (parsed.scheme == "http" and parsed.hostname in ("127.0.0.1", "localhost")
                and parsed.username is None and parsed.path in ("", "/")
                and not parsed.query and not parsed.fragment):
            return parsed.port
    except ValueError:
        pass
    return None


def _probe_ports(host: str, ports: list[int]) -> list[int]:
    """只探测回环地址。会响应 TCP 的端口未必能为 GitHub 建立 HTTPS 隧道。"""
    context = ssl.create_default_context()

    def probe(port):
        connection = HTTPSConnection("127.0.0.1", port, timeout=3, context=context)
        try:
            connection.set_tunnel(host, 443)
            connection.connect()
            return port
        except (OSError, HTTPException):
            return None
        finally:
            connection.close()

    with ThreadPoolExecutor(max_workers=len(_PORTS)) as pool:
        return list(filter(None, pool.map(probe, ports)))


def github_proxy_routes(repo, remote: str) -> Iterator[tuple[str, str | None]]:
    """按需在后台取下一条线路。手动设置（包括留空直连）不参与自动重试。"""
    data = repo.root / "agent-core" / "data"
    manual = _read(data / "github-proxy.json")
    if manual is not None:
        yield "manual", manual
        return

    target = urlsplit(remote)
    windows = getattr(request, "getproxies_registry", lambda: {})()
    system_port = _local_port(windows.get(target.scheme))
    cached_port = _local_port(_read(data / "github-proxy-auto.json"))
    tried = set()
    for port in (system_port, cached_port):
        if port and port not in tried:
            tried.add(port)
            yield "auto", f"http://127.0.0.1:{port}"

    # 让 Git 自己读取其配置和环境，含认证信息的地址不拼到命令行或日志中。
    env = request.getproxies_environment()
    native = (repo.run("config", "--get", "remote.origin.proxy", optional=True)
              or repo.run("config", "--get-urlmatch", "http.proxy", remote, optional=True)
              or env.get(target.scheme) or env.get("all"))
    native_port = _local_port(native)
    if native and native_port not in tried:
        if native_port:
            tried.add(native_port)
        yield "native", None

    # 已记住的端口失效也必须重新探测，且验证实际 Git 域名，不能用 API 可达性代替。
    for port in _probe_ports(target.hostname, [p for p in _PORTS if p not in tried]):
        yield "auto", f"http://127.0.0.1:{port}"
    yield "direct", ""


def remember_github_proxy(project_path: str, url: str):
    """只记住实际完成 fetch 的本机 HTTP 代理。缓存写入失败不影响更新。"""
    data = Path(project_path) / "agent-core" / "data"
    path = data / "github-proxy-auto.json"
    if (data / "github-proxy.json").exists() or _read(path) == url:
        return
    try:
        data.mkdir(parents=True, exist_ok=True)
    except OSError:
        return
    output = QSaveFile(str(path))
    if output.open(QIODevice.WriteOnly):
        output.write(json.dumps({"proxyUrl": url}).encode("utf-8"))
        output.commit()
