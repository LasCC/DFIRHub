"""Build the converter's Python library with the same interpreter as the browser."""

import importlib
import py_compile
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

# These are the standard-library imports on pySigma's startup path. The build
# needs no network access or installed Sigma wheels to follow their dependencies.
for module in (
    "hmac", "html", "http.cookiejar", "http.cookies", "importlib.metadata",
    "importlib.resources", "mimetypes", "numbers", "pickletools", "pkgutil",
    "platform", "pprint", "queue", "sqlite3", "stringprep", "sysconfig",
    "tarfile", "urllib.request", "uuid",
):
    importlib.import_module(module)

stdlib = next(path for path in sys.path if path.endswith(".zip"))
startup = {getattr(module, "__file__", None) for module in sys.modules.values()}
source_file = Path("/tmp/module.py")
bytecode_file = Path("/tmp/module.pyc")

with ZipFile(stdlib) as source, ZipFile("/tmp/stdlib.zip", "w") as archive:
    for entry in source.infolist():
        name = entry.filename
        data = source.read(entry)
        path = f"{stdlib}/{name}"
        # charset-normalizer probes the codecs on import. Leave everything
        # else as source: bytecode is faster to load but usually larger.
        if name.endswith(".py") and (path in startup or name.startswith("encodings/")):
            source_file.write_bytes(data)
            py_compile.compile(
                str(source_file),
                cfile=str(bytecode_file),
                dfile=path,
                doraise=True,
                invalidation_mode=py_compile.PycInvalidationMode.UNCHECKED_HASH,
            )
            data = bytecode_file.read_bytes()
            name += "c"
        archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED, compresslevel=9)
