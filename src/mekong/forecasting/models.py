"""Mô hình: đầu xác suất (Logistic + FFNN, h3 tách mùa phát hành), đầu giá trị SPEI (Ridge + SVR)."""
import numpy as np
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR

ISSUE_DRY = [10, 11, 12, 1, 2, 3, 4]   # tháng phát hành có tín hiệu ở h3


def _balanced(y):
    n = np.bincount(y, minlength=3)
    return (len(y) / (3 * n.clip(min=1)))[y]


class _Pair:
    """Xác suất = (1 - w)·Logistic + w·FFNN. w = 0 là Logistic thuần."""
    def __init__(self, linear, C, w):
        self.linear, self.w = linear, w
        self.logit = make_pipeline(StandardScaler(), LogisticRegression(C=C, class_weight="balanced", max_iter=2000))
        self.ffnn = make_pipeline(StandardScaler(), MLPClassifier(hidden_layer_sizes=(16,), alpha=10.0, max_iter=400,
                                                                  random_state=42))
    @staticmethod
    def _p(model, X):
        out = np.zeros((len(X), 3))
        out[:, model.classes_] = model.predict_proba(X)
        return out
    def fit(self, df, y):
        self.logit.fit(df[self.linear], y)
        if self.w > 0:
            self.ffnn.fit(df[self.linear], y, mlpclassifier__sample_weight=_balanced(y))
        return self
    def predict_proba(self, df):
        p = self._p(self.logit, df[self.linear])
        return p if self.w == 0 else (1 - self.w) * p + self.w * self._p(self.ffnn, df[self.linear])


class DroughtClassifier:
    """seasonal=True (h3): mỗi nhóm tháng phát hành một cặp mô hình."""

    def __init__(self, linear, C=0.01, w=0.5, seasonal=False):
        self.linear, self.C, self.w, self.seasonal = linear, C, w, seasonal

    def _groups(self, df):
        if not self.seasonal:
            return [("all", np.ones(len(df), bool))]
        mask = df["month"].isin(ISSUE_DRY).to_numpy()
        return [("dry", mask), ("wet", ~mask)]

    def fit(self, df, y):
        self.models_ = {g: _Pair(self.linear, self.C, self.w).fit(df[m], y[m]) for g, m in self._groups(df)}
        return self

    def predict_proba(self, df):
        out = np.zeros((len(df), 3))
        for g, m in self._groups(df):
            if m.any():
                out[m] = self.models_[g].predict_proba(df[m])
        return out


class SpeiRegressor:
    """Giá trị SPEI-3 dự báo. Phần Ridge dùng để giải thích đóng góp của từng đặc trưng."""
    def __init__(self, linear):
        self.linear = linear
        self.ridge = make_pipeline(StandardScaler(), Ridge(alpha=30.0))
        self.svr = make_pipeline(StandardScaler(), SVR(C=1.0, gamma=0.001, epsilon=0.1))
    def fit(self, df, y):
        self.ridge.fit(df[self.linear], y)
        self.svr.fit(df[self.linear], y)
        return self
    def predict(self, df):
        return (self.ridge.predict(df[self.linear]) + self.svr.predict(df[self.linear])) / 2
    def contributions(self, df):
        """Đóng góp tuyến tính (chính xác là SHAP của Ridge với đặc trưng độc lập): (base, ma trận n x p)."""
        scaler, ridge = self.ridge[0], self.ridge[1]
        return float(ridge.intercept_), scaler.transform(df[self.linear]) * ridge.coef_


class Platt:
    """Hiệu chỉnh xác suất đa lớp trên OOF."""

    def __init__(self):
        self.model = LogisticRegression(C=10.0, max_iter=2000)

    @staticmethod
    def _x(p):
        return np.log(np.clip(p, 1e-4, 1.0))

    def fit(self, p, y):
        self.model.fit(self._x(p), y)
        return self

    def predict_proba(self, p):
        return self.model.predict_proba(self._x(p))


def apply_policy(p, clim, issue_month, h):
    """h3, phát hành tháng 5-9: không đủ tín hiệu (max p < 0,45) thì lùi về climatology."""
    if h != 3:
        return p
    p = p.copy()
    weak = np.isin(issue_month, [5, 6, 7, 8, 9]) & (p.max(1) < 0.45)
    p[weak] = clim[weak]
    return p


def _offset(bias):
    return np.array([bias[0], 0.0, bias[1]])


def decide(p, bias, issue_month=None):
    """Lớp = argmax(log p + b), b = (b_Hạn, 0, b_Ẩm).

    bias là một cặp (dùng chung) hoặc {"dry": cặp, "wet": cặp} theo mùa phát hành ISSUE_DRY (h3):
    tín hiệu h3 ở hai mùa khác hẳn nhau nên một cặp chung bị mùa mưa kéo lệch.
    """
    if not isinstance(bias, dict):
        return (np.log(np.clip(p, 1e-6, 1)) + _offset(bias)).argmax(1)
    if issue_month is None:
        raise ValueError("bias theo mùa cần tháng phát hành")
    dry = np.isin(np.asarray(issue_month), ISSUE_DRY)[:, None]
    return (np.log(np.clip(p, 1e-6, 1)) + np.where(dry, _offset(bias["dry"]), _offset(bias["wet"]))).argmax(1)
