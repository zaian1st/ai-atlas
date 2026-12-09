(function () {
const { v, pc, tbl, code, flow } = ATLAS;
ATLAS.add('ml', [

/* ====================== Foundations ====================== */
{ id: 'ml-overview', group: 'Foundations', title: 'Machine learning: the big picture',
  tags: ['supervised', 'unsupervised', 'reinforcement', 'self-supervised', 'taxonomy', 'algorithm cheat sheet'],
  summary: 'Learning a function from data instead of writing rules. The paradigms, the main algorithm families, and how to choose.',
  related: ['ml-pipeline', 'linear-regression', 'random-forest', 'kmeans', 'perceptron-mlp'],
  body: `
<h2>Paradigms</h2>
${tbl(['Paradigm', 'Data', 'Goal', 'Examples'], [
  ['Supervised', '(x, y) labelled pairs', 'Predict y for new x', 'Classification (spam?), regression (price)'],
  ['Unsupervised', 'x only', 'Find structure', 'Clustering, dimensionality reduction, anomaly detection'],
  ['Semi-supervised', 'Few labels + many unlabelled', 'Use both', 'Pseudo-labelling, label propagation'],
  ['Self-supervised', 'Labels made from the data itself', 'Learn representations', 'Next-token prediction (LLMs), masked language modelling, contrastive learning (CLIP)'],
  ['Reinforcement learning', 'States, actions, rewards', 'Maximise long-term reward', 'Games, robotics, RLHF for LLMs'],
])}
<h2>Algorithm cheat sheet (tabular data)</h2>
${tbl(['Task', 'Strong baseline', 'Then try', 'Interpretable option'], [
  ['Classification', 'Gradient boosting (LightGBM/XGBoost/CatBoost)', 'Random forest, tuned GBM ensembles', 'Logistic regression, shallow tree'],
  ['Regression', 'Gradient boosting', 'Random forest, regularised linear', 'Linear regression'],
  ['Clustering', 'k-means', 'HDBSCAN, Gaussian mixtures', 'k-means centroids'],
  ['Dim. reduction', 'PCA', 'UMAP / t-SNE (visualisation)', 'PCA loadings'],
  ['Anomaly detection', 'Isolation Forest', 'Autoencoders, LOF', 'z-score rules'],
  ['Text / images / audio', 'Pretrained deep models + embeddings', 'Fine-tuning', 'n/a'],
])}
<div class="callout"><b>No free lunch</b>No algorithm is best on every problem. For tabular data gradient-boosted trees still usually beat deep learning; for unstructured data (text, images, audio) deep learning dominates.</div>
<h2>What "learning" means</h2>
<div class="formula">Choose model f_θ from a hypothesis class
Define loss L(f_θ(x), y)
Minimise empirical risk  (1/n) Σ L(f_θ(xᵢ), yᵢ) + λ·Ω(θ)      ← regularisation
...and what we actually care about is error on UNSEEN data (generalisation).</div>
`},

{ id: 'ml-pipeline', group: 'Foundations', title: 'The ML lifecycle & MLOps',
  tags: ['mlops', 'pipeline', 'feature store', 'model registry', 'drift', 'deployment', 'experiment tracking'],
  summary: 'From problem framing to monitoring in production: the steps, the tools, and where projects usually fail.',
  related: ['feature-engineering', 'cross-validation', 'metrics', 'observability'],
  body: `
${flow(['Frame', 'business metric → ML target', 'a'], '>', ['Data', 'collect, label, validate', 'b'], '>', ['Features', 'clean, encode, split', 'c'], '>', ['Train', 'baseline → tune', 'd'], '>', ['Evaluate', 'offline metrics, slices', 'e'], '>', ['Deploy', 'batch / online / edge', 'a'], '>', ['Monitor', 'drift, quality, cost', 'b'])}
${tbl(['Stage', 'Typical failure', 'Tools'], [
  ['Framing', 'Optimising a proxy nobody cares about', 'Stakeholder KPIs, error-cost analysis'],
  ['Data', 'Label noise, sampling bias, leakage', 'Great Expectations, data contracts, labelling tools'],
  ['Training', 'No baseline; tuning on the test set', 'MLflow, Weights & Biases, Optuna'],
  ['Deployment', 'Training/serving skew', 'Feature stores (Feast), model registry, Docker, BentoML, SageMaker, Vertex'],
  ['Monitoring', 'Silent degradation from drift', 'Evidently, Arize, WhyLabs, custom dashboards'],
])}
<h2>Kinds of drift</h2>
<ul><li><b>Data / covariate drift</b>: P(x) changes (new customer segment).</li><li><b>Concept drift</b>: P(y|x) changes (fraud patterns evolve).</li><li><b>Label drift</b>: P(y) changes (seasonality).</li></ul>
<p>Respond with monitoring (PSI, KS tests on features; performance on delayed labels), scheduled retraining, and shadow/canary deployments.</p>
`},

{ id: 'feature-engineering', group: 'Foundations', title: 'Data preparation & feature engineering',
  tags: ['feature engineering', 'scaling', 'one-hot', 'target encoding', 'missing values', 'leakage', 'imbalance', 'smote'],
  summary: 'Models are only as good as their inputs: cleaning, encoding, scaling, handling imbalance, and avoiding leakage.',
  related: ['ml-pipeline', 'cross-validation', 'metrics'],
  body: `
${tbl(['Problem', 'Techniques'], [
  ['Missing values', 'Drop, mean/median/mode impute, model-based impute, add "is_missing" flag; trees (LightGBM) handle NaN natively'],
  ['Categorical', 'One-hot (low cardinality), ordinal, target/mean encoding (with CV!), hashing, learned embeddings'],
  ['Scale differences', 'Standardisation (z-score), min-max, robust scaler, needed for k-NN, SVM, linear models, neural nets; not for trees'],
  ['Skewed numeric', 'log / Box-Cox / Yeo-Johnson transforms, binning'],
  ['Dates & time', 'Day-of-week, hour, holidays, cyclical sin/cos encoding, lags, rolling windows'],
  ['Text', 'TF-IDF, embeddings from a pretrained model'],
  ['Class imbalance', 'Class weights, resampling (SMOTE, undersampling), threshold tuning, PR-AUC metric'],
  ['Outliers', 'Clip/winsorise, robust losses (Huber), or model them as anomalies'],
])}
<div class="callout bad"><b>Data leakage: the #1 silent killer</b>Information from the test set or the future leaks into training: fitting the scaler on all data before splitting, target encoding without folds, features computed after the prediction time, duplicates across splits. Symptom: amazing offline metrics, poor production results.</div>
${code('python', `from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression

num = ["age", "income", "tenure_months"]
cat = ["country", "plan"]

pre = ColumnTransformer([
    ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", StandardScaler())]), num),
    ("cat", OneHotEncoder(handle_unknown="ignore", min_frequency=20), cat),   # unseen categories won't crash serving
])

# Putting preprocessing INSIDE the pipeline means it is re-fit on each CV fold -> no leakage
model = Pipeline([("pre", pre), ("clf", LogisticRegression(max_iter=1000, class_weight="balanced"))])`)}
`},

{ id: 'gradient-descent', group: 'Foundations', title: 'Gradient descent',
  tags: ['gradient descent', 'sgd', 'mini-batch', 'learning rate', 'convex', 'optimization'],
  summary: 'The workhorse optimiser: repeatedly step against the gradient of the loss. Batch, stochastic and mini-batch variants.',
  related: ['linear-regression', 'optimizers', 'backprop'],
  body: `
<div class="formula">θ ← θ − η · ∇θ L(θ)        η = learning rate</div>
${v('linreg')}
${tbl(['Variant', 'Gradient from', 'Pros', 'Cons'], [
  ['Batch GD', 'All n examples', 'Stable, exact gradient', 'Slow per step, memory'],
  ['Stochastic GD', '1 example', 'Fast steps, noise can escape shallow minima', 'Very noisy'],
  ['Mini-batch GD', 'b examples (32 to 4096)', 'GPU-efficient, standard in deep learning', 'Batch size is another hyperparameter'],
])}
<h2>The learning rate</h2>
<ul><li>Too small → painfully slow. Too large → oscillation or divergence (try lr ≥ 1.0 in the demo above).</li><li>Schedules: step decay, cosine decay, <b>warm-up</b> then decay (standard for Transformers), one-cycle.</li><li>Feature scaling matters: unscaled features make the loss surface an elongated ravine (see <a href="#/t/optimizers">optimizers</a>).</li></ul>
<p>For convex losses (linear/logistic regression) GD reaches the global minimum; for neural networks it finds good local minima/saddle-free regions in practice.</p>
`},

{ id: 'bias-variance', group: 'Foundations', title: 'Bias-variance trade-off, under- & overfitting',
  tags: ['bias', 'variance', 'overfitting', 'underfitting', 'generalization', 'double descent'],
  summary: 'Error = bias² + variance + noise. Too-simple models underfit, too-flexible models memorise noise. Drag the degree to see it.',
  related: ['regularization', 'cross-validation', 'linear-regression'],
  body: `
${v('polyfit')}
<div class="formula">E[(y − f̂(x))²] = Bias[f̂(x)]² + Var[f̂(x)] + σ²   (irreducible noise)</div>
${tbl(['Symptom', 'Diagnosis', 'Fixes'], [
  ['High train error, high test error', 'Underfitting / high bias', 'More features, more capacity, less regularisation, train longer'],
  ['Low train error, high test error', 'Overfitting / high variance', 'More data, regularisation, simpler model, dropout, early stopping, bagging, data augmentation'],
  ['Both low', 'Good fit', 'Ship it, then monitor'],
])}
<div class="callout"><b>Double descent</b>Modern over-parameterised models (huge neural nets) can show test error falling again after the interpolation threshold; one reason giant models generalise despite being able to memorise. The classical U-curve still describes most tabular models.</div>
`},

{ id: 'regularization', group: 'Foundations', title: 'Regularisation: L1, L2, Elastic Net & friends',
  tags: ['regularization', 'l1', 'l2', 'lasso', 'ridge', 'elastic net', 'early stopping', 'dropout'],
  summary: 'Penalising complexity so models generalise. L2 shrinks weights, L1 zeroes them out (feature selection).',
  related: ['bias-variance', 'linear-regression', 'dropout-normalization'],
  body: `
<div class="formula">Ridge (L2):   L + λ Σ θⱼ²        → small, spread-out weights
Lasso (L1):   L + λ Σ |θⱼ|       → sparse weights (many exactly 0)
Elastic Net:  L + λ₁Σ|θⱼ| + λ₂Σθⱼ²</div>
<p>Geometrically, the L1 constraint region is a diamond whose corners lie on the axes, so the optimum often lands where some coordinates are exactly zero.</p>
${tbl(['Technique', 'Where'], [['L1 / L2 / Elastic Net', 'Linear models, logistic regression, neural nets (weight decay)'], ['Tree constraints', 'max_depth, min_samples_leaf, subsampling, learning rate in boosting'], ['Early stopping', 'Stop when validation loss stops improving'], ['Dropout', 'Neural networks'], ['Data augmentation', 'Images, audio, text'], ['Label smoothing', 'Classification networks']])}
${code('python', `from sklearn.linear_model import LassoCV
lasso = LassoCV(cv=5).fit(X_train, y_train)          # picks λ (alpha) by cross-validation
kept = [f for f, w in zip(feature_names, lasso.coef_) if w != 0]
print(f"alpha={lasso.alpha_:.4f}, kept {len(kept)} of {len(feature_names)} features")`)}
`},

{ id: 'cross-validation', group: 'Foundations', title: 'Train/validation/test splits & cross-validation',
  tags: ['cross-validation', 'k-fold', 'stratified', 'time series split', 'hyperparameter tuning', 'grid search'],
  summary: 'Honest estimates of generalisation: hold-out sets, k-fold, stratification, group and time-aware splits, nested CV.',
  related: ['metrics', 'feature-engineering', 'bias-variance'],
  body: `
${tbl(['Scheme', 'When'], [
  ['Hold-out (train/val/test e.g. 70/15/15)', 'Large datasets'],
  ['k-fold (k=5 or 10)', 'Small/medium data; every point validates once'],
  ['Stratified k-fold', 'Classification, especially imbalanced'],
  ['Group k-fold', 'Multiple rows per patient/user/document; keep a group in one fold'],
  ['Time-series split (walk-forward)', 'Anything temporal: never train on the future'],
  ['Nested CV', 'Unbiased estimate when also tuning hyperparameters'],
])}
${code('python', `from sklearn.model_selection import StratifiedKFold, cross_val_score, RandomizedSearchCV
from lightgbm import LGBMClassifier

cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
search = RandomizedSearchCV(
    LGBMClassifier(verbose=-1),
    {"num_leaves": [15, 31, 63], "learning_rate": [0.02, 0.05, 0.1], "min_child_samples": [10, 30, 100]},
    n_iter=15, cv=cv, scoring="average_precision", random_state=42)
search.fit(X_train, y_train)          # tuning only ever sees the training split
print(search.best_params_, search.best_score_)
# Final, single evaluation on the untouched test set:
print(search.score(X_test, y_test))`)}
<div class="callout warn"><b>Golden rule</b>The test set is touched once, at the end. Every decision made by looking at it (features, thresholds, model choice) leaks information and inflates the estimate.</div>
`},

{ id: 'metrics', group: 'Foundations', title: 'Evaluation metrics (classification & regression)',
  tags: ['accuracy', 'precision', 'recall', 'f1', 'roc', 'auc', 'pr-auc', 'confusion matrix', 'rmse', 'mae', 'r2', 'calibration'],
  summary: 'Pick the metric that matches the cost of mistakes. Move the threshold and watch precision, recall and the ROC point change.',
  related: ['cross-validation', 'logistic-regression', 'llm-eval', 'rag-eval'],
  body: `
${v('roc')}
<h2>Classification</h2>
${tbl(['Metric', 'Formula', 'Use when'], [
  ['Accuracy', '(TP+TN)/all', 'Balanced classes, equal error costs'],
  ['Precision', 'TP/(TP+FP)', 'False positives are costly (spam filter, alerts)'],
  ['Recall / sensitivity', 'TP/(TP+FN)', 'Missing positives is costly (cancer screening, fraud)'],
  ['F1 / Fβ', 'harmonic mean of P and R', 'Single number under imbalance; β &gt; 1 favours recall'],
  ['ROC-AUC', 'P(score of random positive &gt; random negative)', 'Threshold-free ranking quality'],
  ['PR-AUC / average precision', 'Area under precision-recall', 'Rare positives (more informative than ROC-AUC)'],
  ['Log loss / Brier', 'Probability quality', 'When calibrated probabilities matter'],
  ['MCC', 'Correlation of predictions & labels', 'Robust single metric for imbalance'],
])}
<h2>Regression</h2>
${tbl(['Metric', 'Notes'], [['MAE', 'Average absolute error; robust to outliers; same units as y'], ['MSE / RMSE', 'Penalises large errors; RMSE in units of y'], ['MAPE / sMAPE', 'Percentage error; undefined/unstable near zero'], ['R²', 'Share of variance explained; can be negative on test data'], ['Pinball / quantile loss', 'Prediction intervals, forecasting']])}
<p>For multi-class: macro (each class equal), micro (each sample equal) and weighted averages. For ranking & retrieval, see <a href="#/t/rag-eval">RAG evaluation</a>.</p>
`},

/* ====================== Linear & instance-based ====================== */
{ id: 'linear-regression', group: 'Supervised: Linear & Instance-based', title: 'Linear regression',
  tags: ['linear regression', 'ols', 'normal equation', 'mse', 'least squares', 'assumptions'],
  summary: 'Fit ŷ = w·x + b by minimising squared error, closed form or gradient descent. Click to add points.',
  related: ['gradient-descent', 'regularization', 'logistic-regression'],
  body: `
${v('linreg')}
<div class="formula">Model:      ŷ = Xθ
Loss (MSE): L(θ) = (1/n)‖Xθ − y‖²
Gradient:   ∇L = (2/n) Xᵀ(Xθ − y)
Closed form (normal equation): θ* = (XᵀX)⁻¹ Xᵀy      O(d³); use GD/SGD when d or n is huge</div>
<h2>Assumptions (for valid inference, less so for prediction)</h2>
<ol><li>Linearity of the relationship.</li><li>Independent errors.</li><li>Homoscedasticity (constant error variance).</li><li>Normal errors (for confidence intervals).</li><li>No severe multicollinearity (inflates coefficient variance; use ridge).</li></ol>
${code('python', `import numpy as np
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.metrics import mean_absolute_error, r2_score

model = LinearRegression().fit(X_train, y_train)
pred = model.predict(X_test)
print("MAE", mean_absolute_error(y_test, pred), "R2", r2_score(y_test, pred))
print(dict(zip(feature_names, model.coef_.round(3))))   # interpretable: effect per unit change

# Polynomial / interaction terms keep the model linear in its PARAMETERS while fitting curves
from sklearn.preprocessing import PolynomialFeatures
from sklearn.pipeline import make_pipeline
curve = make_pipeline(PolynomialFeatures(3), Ridge(alpha=1.0)).fit(X_train, y_train)`)}
${pc(['Fast, interpretable coefficients', 'Strong baseline; extrapolates linearly', 'Closed-form solution'], ['Only linear relations unless you engineer features', 'Sensitive to outliers (try Huber)', 'Collinearity makes coefficients unstable'])}
`},

{ id: 'logistic-regression', group: 'Supervised: Linear & Instance-based', title: 'Logistic regression',
  tags: ['logistic regression', 'sigmoid', 'log loss', 'cross entropy', 'classification', 'softmax'],
  summary: 'A linear model passed through a sigmoid to output probabilities, trained with cross-entropy. The baseline classifier.',
  related: ['linear-regression', 'metrics', 'perceptron-mlp'],
  body: `
${v('logreg')}
<div class="formula">p(y=1|x) = σ(w·x + b) = 1 / (1 + e^−(w·x+b))
Loss (binary cross-entropy): −[y log p + (1−y) log(1−p)]
Log-odds are linear:  log(p/(1−p)) = w·x + b   → eʷʲ is the odds ratio for feature j
Multi-class: softmax(Wx + b)   (multinomial logistic regression)</div>
<p>It is literally a one-neuron neural network with a sigmoid activation. Notice in the demo that it cannot separate the <i>moons</i> or <i>circles</i> datasets: a linear boundary is all it has, unless you add non-linear features.</p>
${pc(['Calibrated-ish probabilities', 'Interpretable odds ratios', 'Fast, works with sparse high-dim data (text TF-IDF)'], ['Linear decision boundary', 'Needs scaling & regularisation', 'Struggles with complex interactions'])}
`},

{ id: 'knn', group: 'Supervised: Linear & Instance-based', title: 'k-Nearest Neighbours',
  tags: ['knn', 'nearest neighbors', 'instance-based', 'lazy learning', 'distance'],
  summary: 'Predict by majority vote (or average) of the k most similar training examples. No training, and the ancestor of vector search.',
  related: ['similarity-metrics', 'ann-overview', 'vector-db'],
  body: `
${v('knn')}
<ul><li><b>Lazy learner</b>: training = storing data; prediction = search. Cost moves to query time, exactly the problem <a href="#/t/ann-overview">ANN indexes</a> solve.</li>
<li><b>k</b>: small → low bias, high variance; large → smoother. Use odd k for binary problems; weight votes by 1/distance.</li>
<li><b>Scale features</b>: otherwise the largest-range feature dominates distance.</li>
<li>Suffers in high dimensions (all points become equidistant) unless the data lies on a lower-dimensional manifold, as learned embeddings do.</li></ul>
${pc(['Zero training, trivially updatable', 'Non-parametric: any boundary shape', 'Naturally multi-class'], ['Slow & memory-heavy at query time', 'Needs scaling and a good metric', 'Curse of dimensionality'])}
`},

{ id: 'svm', group: 'Supervised: Linear & Instance-based', title: 'Support Vector Machines',
  tags: ['svm', 'kernel', 'margin', 'hinge loss', 'rbf', 'support vectors'],
  summary: 'Find the boundary with the widest margin between classes; kernels let it draw non-linear boundaries efficiently.',
  related: ['logistic-regression', 'knn'],
  body: `
<div class="formula">Hard margin:  min ½‖w‖²  s.t.  yᵢ(w·xᵢ + b) ≥ 1
Soft margin:  min ½‖w‖² + C Σ max(0, 1 − yᵢ(w·xᵢ + b))      ← hinge loss
Kernel trick: replace xᵢ·xⱼ by K(xᵢ,xⱼ), e.g. RBF  K = exp(−γ‖xᵢ − xⱼ‖²)</div>
<ul><li>Only the <b>support vectors</b> (points on or inside the margin) define the boundary.</li><li><b>C</b>: large → fewer margin violations (risk overfit); small → wider, softer margin.</li><li><b>γ</b> (RBF): large → wiggly boundary around each point; small → smooth.</li><li>Kernels: linear (text), polynomial, RBF (default), sigmoid.</li></ul>
${pc(['Strong with clear margins & high-dim data (text)', 'Memory-efficient at prediction', 'Convex optimisation, global optimum'], ['Training scales ~O(n² to n³): poor beyond ~100k rows', 'No native probabilities (Platt scaling)', 'Sensitive to C, γ and scaling'])}
`},

{ id: 'naive-bayes', group: 'Supervised: Linear & Instance-based', title: 'Naive Bayes',
  tags: ['naive bayes', 'bayes theorem', 'text classification', 'multinomial', 'gaussian'],
  summary: 'Apply Bayes\' theorem with the "naive" assumption that features are independent given the class. Fast, surprisingly good for text.',
  related: ['logistic-regression', 'metrics'],
  body: `
<div class="formula">P(y | x₁…xₙ) ∝ P(y) · Π P(xᵢ | y)
Predict: argmax_y  log P(y) + Σ log P(xᵢ | y)       (logs avoid underflow)
Laplace smoothing: P(word|y) = (count + α) / (total + α·|V|)</div>
${tbl(['Variant', 'Features'], [['Multinomial', 'Word counts (spam, topic classification)'], ['Bernoulli', 'Binary presence'], ['Gaussian', 'Continuous features'], ['Complement NB', 'Imbalanced text']])}
${pc(['Trains in one pass; tiny data needs', 'Great text baseline', 'Handles many features'], ['Independence assumption → poor probabilities', 'Can\'t learn feature interactions'])}
`},

/* ====================== Trees & ensembles ====================== */
{ id: 'decision-tree', group: 'Trees & Ensembles', title: 'Decision trees (CART)',
  tags: ['decision tree', 'cart', 'gini', 'entropy', 'information gain', 'pruning'],
  summary: 'Recursively split the data on the feature/threshold that best purifies the children. Increase depth and watch it overfit.',
  related: ['random-forest', 'gradient-boosting', 'ensembles'],
  body: `
${v('tree')}
<div class="formula">Gini(S)    = 1 − Σ pₖ²
Entropy(S) = −Σ pₖ log₂ pₖ
Split chosen to maximise:  Impurity(parent) − Σ (|child|/|parent|)·Impurity(child)
Regression trees: minimise variance (MSE) in the children.</div>
<ul><li>Greedy, top-down: each split is locally optimal (finding the globally optimal tree is NP-hard).</li><li>Stop/prune with <code>max_depth</code>, <code>min_samples_leaf</code>, <code>min_impurity_decrease</code>, or cost-complexity pruning (<code>ccp_alpha</code>).</li><li>Boundaries are axis-aligned boxes; see the staircase on the moons dataset.</li></ul>
${code('python', `from sklearn.tree import DecisionTreeClassifier, export_text
tree = DecisionTreeClassifier(max_depth=3, min_samples_leaf=20, random_state=0).fit(X_train, y_train)
print(export_text(tree, feature_names=list(feature_names)))   # human-readable if/else rules`)}
${pc(['Readable rules, no scaling needed', 'Handles mixed types & interactions', 'Fast inference'], ['High variance: small data changes → different tree', 'Overfits when deep', 'Axis-aligned, piecewise-constant predictions'])}
`},

{ id: 'random-forest', group: 'Trees & Ensembles', title: 'Random forest',
  tags: ['random forest', 'bagging', 'bootstrap', 'feature importance', 'oob', 'ensemble'],
  summary: 'Average many deep trees, each trained on a bootstrap sample with random feature subsets. Variance collapses, accuracy rises.',
  related: ['decision-tree', 'gradient-boosting', 'ensembles'],
  body: `
${v('tree', 'forest')}
<h2>Two sources of randomness</h2>
<ol><li><b>Bagging</b> (bootstrap aggregating): each tree sees n rows sampled <i>with replacement</i> (~63% unique).</li><li><b>Feature subsampling</b>: each split considers only a random subset of features (√d for classification, d/3 for regression), <b>decorrelating</b> the trees.</li></ol>
<div class="formula">Var(average of B trees) = ρσ² + (1 − ρ)σ²/B     ← lowering tree correlation ρ is what matters</div>
<ul><li><b>Out-of-bag (OOB) score</b>: each tree is evaluated on the ~37% rows it didn\'t see, free validation.</li><li><b>Feature importance</b>: impurity-based (biased toward high-cardinality features) or permutation importance (preferred); SHAP for per-prediction explanations.</li><li>More trees never overfit; they just cost time. Typical: 200 to 1000 trees.</li></ul>
${code('python', `from sklearn.ensemble import RandomForestClassifier
from sklearn.inspection import permutation_importance

rf = RandomForestClassifier(n_estimators=500, max_features="sqrt", min_samples_leaf=2,
                            oob_score=True, n_jobs=-1, random_state=42).fit(X_train, y_train)
print("OOB accuracy:", rf.oob_score_)
imp = permutation_importance(rf, X_test, y_test, n_repeats=10, random_state=0)   # less biased than impurity importance`)}
${pc(['Strong out-of-the-box, few hyperparameters', 'Robust to noise & outliers, parallel training', 'OOB validation, feature importance'], ['Larger/slower than one tree; less interpretable', 'Usually a bit behind tuned gradient boosting', 'Cannot extrapolate beyond training range'])}
`},

{ id: 'gradient-boosting', group: 'Trees & Ensembles', title: 'Gradient boosting: XGBoost, LightGBM, CatBoost',
  tags: ['gradient boosting', 'xgboost', 'lightgbm', 'catboost', 'gbm', 'boosting', 'adaboost'],
  summary: 'Build trees sequentially, each one fitting the errors (negative gradient) of the ensemble so far. The king of tabular data.',
  related: ['random-forest', 'decision-tree', 'ensembles'],
  body: `
${v('boosting')}
<div class="formula">F₀(x) = argmin_c Σ L(yᵢ, c)
For m = 1..M:
  rᵢ = −∂L(yᵢ, F(xᵢ))/∂F         (pseudo-residuals; = yᵢ − F(xᵢ) for squared loss)
  fit tree hₘ to rᵢ
  Fₘ(x) = Fₘ₋₁(x) + η·hₘ(x)       (η = learning rate / shrinkage)</div>
${tbl(['Library', 'Distinctive ideas'], [
  ['XGBoost', 'Second-order (Newton) gradients, explicit regularisation of leaf weights, sparsity-aware splits'],
  ['LightGBM', 'Histogram-based splits, <b>leaf-wise</b> growth, GOSS sampling, EFB feature bundling → very fast on large data'],
  ['CatBoost', 'Ordered target statistics for categorical features, symmetric (oblivious) trees, strong defaults'],
  ['AdaBoost (classic)', 'Re-weights misclassified samples; exponential loss'],
])}
${code('python', `import lightgbm as lgb

model = lgb.LGBMClassifier(
    n_estimators=5000,          # set high and let early stopping pick the real number
    learning_rate=0.03,         # smaller eta = more trees, usually better generalisation
    num_leaves=63, min_child_samples=40,
    subsample=0.8, subsample_freq=1, colsample_bytree=0.8,   # row/column sampling adds randomness like RF
    reg_lambda=1.0)
model.fit(X_train, y_train, eval_set=[(X_val, y_val)],
          callbacks=[lgb.early_stopping(200), lgb.log_evaluation(500)])`)}
${pc(['State of the art on most tabular benchmarks', 'Handles missing values, mixed feature types', 'Custom losses (ranking: LambdaMART)'], ['More hyperparameters; can overfit noisy data', 'Sequential → slower training than RF', 'Still can\'t extrapolate'])}
`},

{ id: 'ensembles', group: 'Trees & Ensembles', title: 'Ensemble methods: bagging, boosting, stacking, voting',
  tags: ['ensemble', 'bagging', 'boosting', 'stacking', 'voting', 'blending'],
  summary: 'Combine many models to beat any single one. Bagging cuts variance, boosting cuts bias, stacking learns how to combine.',
  related: ['random-forest', 'gradient-boosting'],
  body: `
${tbl(['Method', 'How', 'Reduces', 'Example'], [
  ['Bagging', 'Train models on bootstrap samples in parallel, average', 'Variance', 'Random forest, bagged nets'],
  ['Boosting', 'Train sequentially on previous errors', 'Bias (and variance with shrinkage)', 'XGBoost, LightGBM, AdaBoost'],
  ['Voting', 'Majority (hard) or average probabilities (soft) of diverse models', 'Variance', 'LR + RF + GBM'],
  ['Stacking', 'Meta-model trained on out-of-fold predictions of base models', 'Both', 'Kaggle-winning blends'],
  ['Snapshot / seed ensembles', 'Same architecture, different seeds/checkpoints', 'Variance', 'Deep learning'],
])}
<div class="callout"><b>Why ensembles work</b>Averaging errors that are not perfectly correlated cancels them out. Diversity (different algorithms, features, data subsets) matters more than the strength of each member. The same intuition powers <a href="#/t/prompting-techniques">self-consistency</a> in LLM prompting and RRF in retrieval.</div>
`},

/* ====================== Unsupervised ====================== */
{ id: 'kmeans', group: 'Unsupervised Learning', title: 'k-means clustering',
  tags: ['kmeans', 'clustering', 'centroid', 'elbow', 'silhouette', 'k-means++'],
  summary: 'Alternate between assigning points to the nearest centroid and moving centroids to their cluster mean.',
  related: ['clustering', 'ivf-pq', 'pca'],
  body: `
${v('kmeans')}
<div class="formula">Objective (inertia / WCSS): Σₖ Σ_{x∈Cₖ} ‖x − μₖ‖²
Lloyd\'s algorithm: assign → update → repeat until assignments stop changing
Each step never increases the objective → converges (to a local optimum)</div>
<ul><li><b>Initialisation</b>: k-means++ spreads initial centroids (probability ∝ squared distance), far better than random.</li><li><b>Choosing k</b>: elbow on inertia, silhouette score, gap statistic, or domain needs.</li><li><b>Assumes</b> roughly spherical, similar-size clusters; scale features first.</li><li>Variants: mini-batch k-means (huge data), k-medoids (robust), spherical k-means (cosine, text embeddings).</li></ul>
<div class="callout"><b>Hidden everywhere in AI infra</b>k-means builds IVF cells in vector indexes, PQ codebooks, topic clusters for RAPTOR-style summarisation, and data deduplication pipelines.</div>
`},

{ id: 'clustering', group: 'Unsupervised Learning', title: 'Other clustering: DBSCAN, HDBSCAN, hierarchical, GMM',
  tags: ['dbscan', 'hdbscan', 'hierarchical', 'agglomerative', 'gmm', 'gaussian mixture', 'spectral'],
  summary: 'When clusters are not round, not equal-sized, or the number is unknown.',
  related: ['kmeans', 'tsne-umap', 'anomaly-detection'],
  body: `
${tbl(['Algorithm', 'Idea', 'Needs k?', 'Shapes', 'Outliers'], [
  ['k-means', 'Nearest centroid', 'Yes', 'Convex/spherical', 'Assigned anyway'],
  ['DBSCAN', 'Dense regions: ≥ minPts within ε', 'No', 'Arbitrary', 'Labelled noise'],
  ['HDBSCAN', 'DBSCAN over all ε, keeps stable clusters', 'No', 'Arbitrary, varying density', 'Labelled noise, popular for embedding/topic clustering (BERTopic)'],
  ['Agglomerative (hierarchical)', 'Merge closest clusters bottom-up (Ward, average, single linkage)', 'Cut dendrogram', 'Depends on linkage', 'Weak'],
  ['Gaussian Mixture (GMM)', 'Soft assignment via EM', 'Yes', 'Ellipses', 'Low likelihood'],
  ['Spectral', 'k-means on graph Laplacian eigenvectors', 'Yes', 'Non-convex', 'Weak'],
])}
${code('python', `import hdbscan, umap
# Common recipe for clustering text embeddings: reduce dims first, then density-based clustering
low = umap.UMAP(n_components=10, metric="cosine", random_state=42).fit_transform(embeddings)
labels = hdbscan.HDBSCAN(min_cluster_size=15).fit_predict(low)   # -1 = noise / outlier`)}
`},

{ id: 'pca', group: 'Unsupervised Learning', title: 'Principal Component Analysis (PCA)',
  tags: ['pca', 'dimensionality reduction', 'eigenvectors', 'svd', 'explained variance'],
  summary: 'Rotate the data onto orthogonal axes of maximal variance; keep the top few to compress with minimal information loss.',
  related: ['tsne-umap', 'kmeans', 'ivf-pq'],
  body: `
${v('pca')}
<div class="formula">Centre X → covariance Σ = XᵀX/(n−1) → eigendecomposition Σ = VΛVᵀ (or SVD X = UΣVᵀ)
Project: Z = X·V_k     (top-k eigenvectors)
Explained variance ratio of PC i = λᵢ / Σλ</div>
<ul><li>Linear, deterministic, fast; components are interpretable as feature combinations (loadings).</li><li>Uses: compression, denoising, decorrelation, visualisation, speeding up downstream models.</li><li>Standardise features first unless they share units.</li></ul>
${code('python', `from sklearn.decomposition import PCA
pca = PCA(n_components=0.95)          # keep as many components as needed for 95% of variance
Z = pca.fit_transform(X_scaled)
print(Z.shape, pca.explained_variance_ratio_[:5])`)}
`},

{ id: 'tsne-umap', group: 'Unsupervised Learning', title: 't-SNE & UMAP',
  tags: ['tsne', 'umap', 'visualization', 'manifold', 'embeddings'],
  summary: 'Non-linear methods that preserve local neighbourhoods: the standard way to look at embedding spaces in 2-D.',
  related: ['pca', 'clustering', 'embeddings'],
  body: `
${tbl(['', 't-SNE', 'UMAP'], [['Preserves', 'Local neighbourhoods', 'Local + more global structure'], ['Speed', 'Slower (Barnes-Hut / FFT variants help)', 'Fast, scales to millions'], ['Transform new points', 'No (re-run)', 'Yes'], ['Key params', 'perplexity (5 to 50)', 'n_neighbors, min_dist'], ['Use for', 'Visualisation', 'Visualisation & pre-clustering']])}
<div class="callout warn"><b>Reading these plots</b>Cluster sizes and distances between clusters in t-SNE/UMAP plots are not meaningful. Different seeds/parameters give different pictures. Use them for exploration, not proof.</div>
`},

{ id: 'anomaly-detection', group: 'Unsupervised Learning', title: 'Anomaly & outlier detection',
  tags: ['anomaly detection', 'isolation forest', 'lof', 'one-class svm', 'autoencoder', 'fraud'],
  summary: 'Find the rare points that don\'t fit: fraud, defects, intrusions, sensor faults.',
  related: ['clustering', 'autoencoders', 'time-series-forecasting'],
  body: `
${tbl(['Method', 'Idea', 'Good for'], [
  ['Statistical (z-score, IQR, robust MAD)', 'Distance from typical values', 'Univariate, quick rules'],
  ['Isolation Forest', 'Anomalies are isolated by fewer random splits', 'Tabular, fast, strong default'],
  ['Local Outlier Factor', 'Density relative to neighbours', 'Local anomalies in clusters of varying density'],
  ['One-class SVM', 'Boundary around normal data', 'Small/medium data'],
  ['Autoencoder reconstruction error', 'Normal data reconstructs well', 'Images, sensors, high-dim'],
  ['Forecast residuals', 'Big gap between prediction and actual', 'Time series'],
])}
${code('python', `from sklearn.ensemble import IsolationForest
iso = IsolationForest(n_estimators=300, contamination=0.01, random_state=0).fit(X)
scores = -iso.score_samples(X)          # higher = more anomalous
flags = iso.predict(X) == -1`)}
`},

/* ====================== Other ML ====================== */
{ id: 'reinforcement-learning', group: 'Other Paradigms', title: 'Reinforcement learning',
  tags: ['reinforcement learning', 'mdp', 'q-learning', 'policy gradient', 'ppo', 'reward', 'bellman'],
  summary: 'An agent learns by trial and error to maximise cumulative reward. Also the engine behind RLHF and reasoning-model training.',
  related: ['rlhf-dpo', 'reasoning-models', 'agent-patterns'],
  body: `
${flow(['Agent', 'policy π(a|s)', 'a'], '>', ['Action aₜ', '', 'b'], '>', ['Environment', 'transition P(s′|s,a)', 'c'], '>', ['Reward rₜ, state sₜ₊₁', '', 'd'])}
<div class="formula">Return:   Gₜ = Σₖ γᵏ rₜ₊ₖ₊₁           (γ = discount)
Bellman:  Q*(s,a) = E[r + γ max_a′ Q*(s′,a′)]
Q-learning update: Q(s,a) ← Q(s,a) + α [r + γ max_a′ Q(s′,a′) − Q(s,a)]</div>
${tbl(['Family', 'Learns', 'Algorithms'], [
  ['Value-based', 'Q(s,a), act greedily', 'Q-learning, SARSA, DQN'],
  ['Policy gradient', 'π directly by ∇ log π · advantage', 'REINFORCE, A2C/A3C'],
  ['Actor-critic', 'Policy + value baseline', 'PPO, SAC, TD3'],
  ['Model-based', 'Learns the environment model, plans', 'MuZero, Dreamer'],
  ['Offline RL', 'From a fixed dataset', 'CQL, IQL'],
])}
<p>Key tensions: <b>exploration vs exploitation</b> (ε-greedy, entropy bonuses), credit assignment over long horizons, reward hacking. In LLMs: <b>PPO</b> for RLHF, <b>GRPO</b> (group-relative advantages, no critic) and RL with verifiable rewards (math, code tests) for reasoning models.</p>
`},

{ id: 'time-series-forecasting', group: 'Other Paradigms', title: 'Time-series forecasting',
  tags: ['forecasting', 'arima', 'prophet', 'seasonality', 'lag features', 'lstm', 'time series foundation model'],
  summary: 'Predicting future values from history: classical statistics, gradient boosting on lag features, deep and foundation models.',
  related: ['time-series', 'gradient-boosting', 'rnn-lstm', 'cross-validation'],
  body: `
${tbl(['Approach', 'Examples', 'When'], [
  ['Naive / seasonal naive', 'Last value, same day last week', 'Always compute; it is your baseline'],
  ['Exponential smoothing', 'ETS, Holt-Winters', 'Trend + seasonality, few series'],
  ['ARIMA / SARIMAX', 'Box-Jenkins', 'Stationary(-ised) univariate with exogenous vars'],
  ['Prophet', 'Additive trend + seasonality + holidays', 'Business series with calendar effects'],
  ['ML on lag features', 'LightGBM with lags, rolling stats, calendar features', 'Many related series (retail demand), very strong'],
  ['Deep learning', 'DeepAR, N-BEATS, TFT, PatchTST', 'Large collections of series'],
  ['Foundation models', 'Chronos, TimesFM, Moirai, TimeGPT', 'Zero-shot forecasts without training'],
])}
<div class="callout warn"><b>Evaluation</b>Use walk-forward (rolling-origin) validation; never shuffle. Report MASE or sMAPE alongside MAE, and compare against the seasonal naive baseline.</div>
`},

{ id: 'recommender-systems', group: 'Other Paradigms', title: 'Recommender systems',
  tags: ['recommender', 'collaborative filtering', 'matrix factorization', 'two-tower', 'retrieval ranking'],
  summary: 'Collaborative filtering, matrix factorisation and two-tower retrieval: the same retrieve-then-rank pattern RAG uses.',
  related: ['embeddings', 'reranking', 'vector-db'],
  body: `
${tbl(['Approach', 'Idea'], [
  ['Content-based', 'Recommend items similar to ones the user liked (item features/embeddings)'],
  ['User/item collaborative filtering', '"Users like you also liked…" from the interaction matrix'],
  ['Matrix factorisation (ALS, SVD++)', 'R ≈ U·Vᵀ: users and items as latent vectors; score = dot product'],
  ['Two-tower neural retrieval', 'User tower and item tower produce embeddings; ANN search for candidates'],
  ['Learning-to-rank', 'GBM / deep model re-scores candidates with rich features (LambdaMART)'],
  ['Sequential / generative', 'Transformers over interaction sequences (SASRec, generative retrieval)'],
])}
<p>Production recommenders use a <b>funnel</b>: candidate generation (millions → thousands, ANN) → ranking (thousands → hundreds) → re-ranking for diversity, freshness and business rules. RAG pipelines mirror this exactly: retrieve → rerank → assemble context.</p>
`},
]);
})();
