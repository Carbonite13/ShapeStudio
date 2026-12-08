from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    HttpUrl,
    Field,
    SecretStr,
    field_validator,
)
from pydantic import model_validator, model_serializer
from typing import Annotated, Self
from pathlib import Path
from openai import OpenAI

__all__ = ["Metadata", "Locations", "Runtime"]

project_root = Path(".").parent.resolve()
server_root = Path(".").resolve()


class Metadata(BaseModel):
    """
    Store metadata about the application, such as author and similar
    details which are safe to be shared.
    """

    name: Annotated[
        str,
        Field(
            default="Shape Studio", max_length=30, description="Name of the application"
        ),
    ]

    author: Annotated[
        str, Field(default="Unknown", max_length=50, description="Name of the author")
    ]

    contact: Annotated[
        EmailStr, Field("example@org.com", description="Contact details of the author")
    ]

    description: Annotated[
        str,
        Field(
            "Simple HTTP Response server",
            description="Description of the application and its indented purpose",
        ),
    ]


class Locations(BaseModel):
    """
    Store and track locations all around the application
    such as static paths and page route configurations
    """

    root: Annotated[Path, Field(..., description="Project root directory")]
    assets: Annotated[
        Path,
        Field(
            ...,
            description="Front-end configuration, assets directory which will be mounted as static path",
        ),
    ]
    home: Annotated[
        Path,
        Field(
            None, description="Override index file, default is project_root/index.html"
        ),
    ]

    log: Annotated[
        Path,
        Field(
            ...,
            description="Log retention directory",
        ),
    ]

    pages: Annotated[
        Path,
        Field(
            ...,
            description="Page storage location",
        ),
    ]

    sroot: Annotated[Path, Field(None, description="Server root directory")]

    @model_serializer
    def response_flavour(self) -> dict[str, str]:
        return {
            x: str(getattr(self, x).resolve())
            for x in ["home", "root", "assets", "log", "sroot", "pages"]
        }

    @model_validator(mode="after")
    def validate_paths(self) -> "Locations":
        # configure the root directory initially, and set every other
        # directories relative to project root

        self.root = self.root
        self.root.resolve(strict=True)

        self.sroot = self.root / "pot"
        self.sroot.resolve(strict=True)

        for directory, path in (
            ("assets", self.assets),
            ("pages", self.pages),
        ):
            path = self.root / path
            path.resolve(strict=True)
            self.__setattr__(directory, path)
            """
            if not path.exists(follow_symlinks=False):
                raise Exception(
                    f"Directory {str(path.resolve())} not found at project root"
                )
            """

        for directory, path in (("log", self.log),):
            path = self.sroot / path
            path.resolve(strict=True)
            self.__setattr__(directory, path)
            """
            if not path.exists(follow_symlinks=False):
                raise Exception(
                    f"Directory {str(path.resolve())} not found at server root"
                )
            """

        # if home is null value, set its value to its default value
        # i.e, index.html, at the project root
        if self.home is None:
            self.home = self.pages / "index.html"
            if not self.home.exists(follow_symlinks=False):
                raise Exception(f"Default project root file not found")

        return self


class Runtime(BaseModel):
    """
    Handle runtime configuration such as port, host and other network
    parameters.
    """

    host: Annotated[HttpUrl, Field("http://0.0.0.0", description="http bind url")]

    port: Annotated[
        int,
        Field(
            default=0,
            ge=0,
            description="Port number to be set for the application, 0 means the port number will be passed through commandline when invoking the server",
        ),
    ]

    allow_origins: Annotated[
        list[HttpUrl], Field(..., description="List of allowed origins")
    ]

    allow_methods: Annotated[
        list[str], Field(["GET", "POST"], description="Methods to be allowed")
    ]

    enable_https_redirect: Annotated[
        bool,
        Field(
            True,
            description="Flag to configure https redirection from non-https schemes",
        ),
    ]

    trusted_hosts: Annotated[
        list[str], Field(["*"], description="List of host:port pair strings")
    ]

    rate_limits: Annotated[str, Field("100/minute", description="n/min")]

    proxy_hosts: Annotated[
        list[HttpUrl | str],
        Field(
            ["127.0.0.1"],
            description="List of allowed proxy hosts",
        ),
    ]


class Agent(BaseModel):
    agent_root: Annotated[Path, Field(default=project_root / "pot/agents/")]

    # all subsequent files and locations are relative
    # to the agent root directory
    tasks: Annotated[
        Path, Field("tasks.json", description="Task list json configuration json file")
    ]

    config: Annotated[
        Path, Field(f"config.json", description="Model configuration json file")
    ]

    base_url: Annotated[
        HttpUrl,
        Field(
            default="http://127.0.0.1:11434",
            description="Base url of the agent, defaults to local ollama endpoint",
        ),
    ]

    api_key: Annotated[
        SecretStr,
        Field("OLLAMA_KEY", description="API key for the platform, endpoints"),
    ]

    model: Annotated[str, Field(..., description="Name of the model to use")]

    @model_validator(mode="after")
    def model_exists(self) -> Self:
        client = OpenAI(
            base_url=self.base_url.encoded_string(),
            api_key=self.api_key.get_secret_value(),
        )
