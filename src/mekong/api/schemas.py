"""Bản Pydantic của website_ui/src/lib/api/types.ts. tests/test_api_contract.py so tên trường với file đó."""
from typing import Literal

from pydantic import BaseModel, ConfigDict


class ClassProbs(BaseModel):
    drought: float
    normal: float
    wet: float


class ForecastHorizon(BaseModel):
    h: int
    target: str
    q50: float
    q10: float
    q90: float
    probs: ClassProbs
    cls: Literal[0, 1, 2]
    observed: float | None


class Forecast(BaseModel):
    station: str
    issued: str
    horizons: list[ForecastHorizon]


class History(BaseModel):
    model_config = ConfigDict(extra="allow")     # các chuỗi khác trả thêm theo [series: string]
    station: str
    months: list[str]
    spei3: list[float | None]
    q_TC_anom: list[float | None]
    q_KR_anom: list[float | None]


class SriParts(BaseModel):
    flow: float
    drought: float
    wind: float
    tide: float


class SalinityHorizon(BaseModel):
    h: int
    target: str
    sri: float
    parts: SriParts
    factor: float
    dry: bool
    level: Literal["low", "medium", "high"]


class SriThresholds(BaseModel):
    p60: float
    p85: float
    n: int


class SalinityItem(BaseModel):
    station: str
    horizons: list[SalinityHorizon]


class SalinityRisk(BaseModel):
    month: str
    thresholds: SriThresholds
    labels: dict[str, str]
    items: list[SalinityItem]


class ShapValue(BaseModel):
    feature: str
    label: str
    raw: float | None
    shap: float


class Explanation(BaseModel):
    station: str
    h: int
    month: str
    base: float
    prediction: float
    values: list[ShapValue]


class HorizonMetrics(BaseModel):
    h: int
    confusion: list[list[int]]
    recall: list[float]
    balanced_accuracy: float


class BaselineRow(BaseModel):
    model: str
    ba: list[float]


class Metrics(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    split: str
    classes: list[str]
    target: float
    horizons: list[HorizonMetrics]
    baselines: list[BaselineRow]


class Source(BaseModel):
    title: str
    source: str
    note: str | None = None


class Action(BaseModel):
    id: int
    priority: Literal[1, 2, 3]
    crop: str | None = None
    cropName: str
    title: str
    why: str
    explanation: str | None
    sources: list[Source]


class Recommendations(BaseModel):
    station: str
    month: str
    crops: list[str]
    actions: list[Action]


class ChatRequest(BaseModel):
    message: str
    station: str
    month: str | None = None


class ChatReply(BaseModel):
    answer: str
    sources: list[Source]


class Meta(BaseModel):
    firstIssue: str
    latest: str
