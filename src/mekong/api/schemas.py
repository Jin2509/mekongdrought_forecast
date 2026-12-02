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


ChatStatus = Literal["ok", "no_document", "refused", "no_citation", "truncated", "error", "no_index", "budget"]


class ChatReply(BaseModel):
    status: ChatStatus
    answer: str
    sources: list[Source]


class Meta(BaseModel):
    firstIssue: str
    latest: str
    testEnd: str


# ---------------------------------------------------------------- trang Số liệu (services.report)
class SearchConfig(BaseModel):
    h: int
    c: float
    w: float
    oofBa: float
    trainBa: float
    gap: float
    isSelected: bool


class OofScores(BaseModel):
    ba: float
    ci95: list[float]
    accuracy: float


class TestScores(BaseModel):
    n: int
    accuracy: float
    ba: float
    ci95: list[float]
    pod: float
    far: float
    csi: float
    hss: float
    persistenceBa: float
    climatologyBa: float
    baGainCi95: list[float]
    confusion: list[list[int]]
    recall: list[float]


class LogLoss(BaseModel):
    oof: float
    test: float
    climatology: float
    uniform: float


class TrainingSummary(BaseModel):
    ffnnWeight: float
    lossCurve: list[float]
    logitIterations: list[int]
    logLoss: LogLoss


class RocCurve(BaseModel):
    points: list[list[float]]
    auc: float
    positives: int
    negatives: int


class SpeiStationScores(BaseModel):
    station: str
    r: float | None
    rmse: float | None
    bias: float | None
    coverage: float | None
    hitRate: float | None
    persistenceR: float | None
    persistenceRmse: float | None


class SpeiScores(BaseModel):
    r: float | None
    rmse: float | None
    bias: float | None
    coverage: float | None
    hitRate: float | None
    persistenceR: float | None
    persistenceRmse: float | None
    stations: list[SpeiStationScores]


class HorizonReport(BaseModel):
    h: int
    oof: OofScores
    test: TestScores
    training: TrainingSummary
    roc: RocCurve
    spei: SpeiScores


class SpeiPoint(BaseModel):
    station: str
    h: int
    target: str
    split: Literal["test", "forward"]
    observed: float | None
    q10: float | None
    q50: float | None
    q90: float | None


class ForwardGate(BaseModel):
    name: str
    label: str
    ok: bool
    detail: str


class ForwardHorizon(BaseModel):
    h: int
    n: int
    droughts: int
    observedMonths: int
    accuracy: float | None
    ba: float | None
    pod: float | None
    far: float | None
    r: float | None
    rmse: float | None
    coverage: float | None
    persistenceR: float | None
    persistenceRmse: float | None
    persistenceBa: float | None


class ForwardReport(BaseModel):
    created: str
    issueMonths: list[str]
    issueWindow: list[str]
    observedUntil: str
    gates: list[ForwardGate]
    horizons: list[ForwardHorizon]


class SriYear(BaseModel):
    year: int
    n: int
    highShare: float | None
    isEvent: bool


class SalinityReport(BaseModel):
    p60: float | None
    p85: float | None
    n: int
    years: list[SriYear]
    events: list[SriYear]


class RagReport(BaseModel):
    mode: str
    minScore: float | None
    topK: int
    documents: int
    chunks: int
    facts: int
    questionsIn: int
    questionsOut: int
    hit5: float | None
    mrr: float | None
    refusedOut: int
    falseRefusalIn: float | None
    citedRate: float | None


class AcceptanceGate(BaseModel):
    name: str
    ok: bool
    detail: str


class AcceptanceWeek(BaseModel):
    week: str
    gates: list[AcceptanceGate]


class Report(BaseModel):
    salinity: SalinityReport | None = None
    rag: RagReport | None = None
    acceptance: list[AcceptanceWeek] = []
    updated: str
    testEnd: str
    forward: ForwardReport | None
    testPeriod: list[str]
    target: float
    maxGap: float
    stations: int
    features: int
    search: list[SearchConfig]
    horizons: list[HorizonReport]
    speiSeries: list[SpeiPoint]
