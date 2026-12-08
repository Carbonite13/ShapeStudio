# Agentic Stuff
from openai import AsyncOpenAI
from agents import Agent, OpenAIChatCompletionsModel, set_tracing_disabled

# Other stuff
from pathlib import Path
from typing import Any
from json import loads


class FunctionGenerator:
    """
    Build the function builder agent, using the configuration file config.
    json (default) to configure and the task file tasks.json (default) to
    identify and execute tasks.
    """

    __slots__ = ("config", "_config")

    def __new__(cls, config_file: str = "config.json"):

        # load the configuration file
        config = Path(config_file).resolve(strict=True)


    @property
    def config(self):
        return self._config

    @config.setter
    def config(self, value: dict[str, Any]):
        self._config = value
