"""
Using the pyproject.toml file for additional variable storage
rather than the traidional .env approach, due to lack of
security variables and critical values in the application.
"""

from pydantic_settings import (
    BaseSettings,
    SettingsConfigDict,
    PydanticBaseSettingsSource,
    TomlConfigSettingsSource,
)
from typing import Annotated, Literal
from pydantic import Field

from models.config import Locations, Metadata, Runtime


class Config(BaseSettings):
    """
    Server runtime variables and critical configuration
    """

    profile: Annotated[
        Literal["dev", "prod"],
        Field(
            default="prod",
            description="Current running profile, based on which observability and other factors will be updated",
        ),
    ]

    locations: Locations
    meta: Metadata
    runtime: Runtime

    model_config = SettingsConfigDict(
        validate_assignment=True,
        toml_file="./pyproject.toml",
        toml_table_header=("tool", "pot"),
        env_prefix="STUDIO_",
        extra="ignore",
    )

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls: type[BaseSettings],
        init_settings: PydanticBaseSettingsSource,
        env_settings: PydanticBaseSettingsSource,
        dotenv_settings: PydanticBaseSettingsSource,
        file_secret_settings: PydanticBaseSettingsSource,
    ) -> tuple[PydanticBaseSettingsSource, ...]:
        return (
            init_settings,
            env_settings,
            dotenv_settings,
            file_secret_settings,
            TomlConfigSettingsSource(settings_cls),
        )


# global instance
config = Config()  # pyright: ignore

if __name__ == "__main__":
    if config.profile == "dev":
        import pprint

        pprint.pprint(config.model_dump(), indent=3)
