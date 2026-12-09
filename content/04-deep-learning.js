(function () {
const { v, pc, tbl, code, flow } = ATLAS;
ATLAS.add('dl', [

/* ====================== Foundations ====================== */
{ id: 'perceptron-mlp', group: 'Foundations', title: 'Neurons, perceptrons & multi-layer networks',
  tags: ['neural network', 'perceptron', 'mlp', 'universal approximation', 'playground', 'hidden layer'],
  summary: 'Stack linear layers with non-linear activations and you get a universal function approximator. Train one live below.',
  related: ['backprop', 'activations', 'optimizers', 'logistic-regression'],
  body: `
${v('mlp')}
<div class="formula">One neuron:   a = φ(w·x + b)
One layer:    h = φ(Wx + b)               W ∈ ℝ^{out×in}
MLP:          ŷ = f_L(…f_2(f_1(x)))       each fₗ = φ(Wₗ·+bₗ)
Without φ, any depth collapses to a single linear map, non-linearity is everything.</div>
<ul><li><b>Perceptron</b> (Rosenblatt, 1958): a single neuron with a step function. Minsky &amp; Papert showed it cannot learn XOR; try "xor" with no hidden layer in the playground.</li>
<li><b>Universal approximation theorem</b>: one hidden layer with enough units can approximate any continuous function on a compact set. Depth makes it <i>efficient</i>: deep networks represent hierarchical features with far fewer units.</li>
<li><b>Parameters</b> per dense layer: in × out + out. The playground shows the count live.</li></ul>
${code('python', `import torch, torch.nn as nn

class MLP(nn.Module):
    def __init__(self, d_in=2, hidden=(16, 16), d_out=1, p_drop=0.1):
        super().__init__()
        layers, prev = [], d_in
        for h in hidden:
            layers += [nn.Linear(prev, h), nn.ReLU(), nn.Dropout(p_drop)]   # linear -> nonlinearity -> regularise
            prev = h
        layers.append(nn.Linear(prev, d_out))      # raw logits: the loss applies sigmoid/softmax itself (numerically stable)
        self.net = nn.Sequential(*layers)

    def forward(self, x):
        return self.net(x)

model = MLP()
loss_fn = nn.BCEWithLogitsLoss()
opt = torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=1e-2)

for xb, yb in loader:                 # the canonical 5-line training step
    opt.zero_grad()
    loss = loss_fn(model(xb).squeeze(-1), yb)
    loss.backward()                   # backprop fills .grad
    opt.step()`)}
`},

{ id: 'backprop', group: 'Foundations', title: 'Backpropagation & automatic differentiation',
  tags: ['backpropagation', 'chain rule', 'autograd', 'computational graph', 'gradient'],
  summary: 'The chain rule applied efficiently backwards through a computation graph: one backward pass gives the gradient for every weight.',
  related: ['perceptron-mlp', 'optimizers', 'vanishing-gradients'],
  body: `
${flow(['Forward pass', 'compute activations, cache them', 'a'], '>', ['Loss', 'scalar L', 'b'], '>', ['Backward pass', 'δ flows from output to input', 'c'], '>', ['Gradients', '∂L/∂W for every layer', 'd'], '>', ['Optimizer step', 'W ← W − η·grad', 'e'])}
<div class="formula">For layer l with z = W a_prev + b,  a = φ(z):
δ_l   = ∂L/∂z_l = (W_{l+1}ᵀ δ_{l+1}) ⊙ φ′(z_l)        ← error propagated backwards
∂L/∂W_l = δ_l · a_{l−1}ᵀ          ∂L/∂b_l = δ_l
Output layer with sigmoid/softmax + cross-entropy:  δ_L = ŷ − y   (beautifully simple)</div>
<p>The playground on the <a href="#/t/perceptron-mlp">MLP page</a> implements exactly these lines in ~15 lines of JavaScript.</p>
<h2>Autodiff</h2>
<ul><li><b>Reverse-mode</b> AD (backprop) costs ~1 to 3× a forward pass regardless of the number of parameters, perfect for "one scalar loss, billions of weights".</li><li>Frameworks (PyTorch autograd, JAX, TensorFlow) record the graph of operations and apply local derivative rules.</li><li><b>Memory</b>: activations must be stored for the backward pass → activation checkpointing trades recompute for memory when training big models.</li></ul>
${code('python', `import torch
x = torch.tensor(2.0, requires_grad=True)
y = x ** 3 + 2 * x          # graph recorded on the fly
y.backward()
print(x.grad)               # dy/dx = 3x^2 + 2 = 14`)}
`},

{ id: 'activations', group: 'Foundations', title: 'Activation functions',
  tags: ['activation', 'relu', 'gelu', 'silu', 'swish', 'sigmoid', 'tanh', 'softmax', 'swiglu'],
  summary: 'The non-linearities that give networks their power, and the source of vanishing or dying gradients.',
  related: ['perceptron-mlp', 'vanishing-gradients', 'transformer'],
  body: `
${v('activations')}
${tbl(['Function', 'Formula', 'Range', 'Used in', 'Note'], [
  ['Sigmoid', '1/(1+e^−x)', '(0,1)', 'Binary outputs, gates in LSTM', 'Saturates → vanishing gradients'],
  ['Tanh', '(eˣ−e^−x)/(eˣ+e^−x)', '(−1,1)', 'RNNs', 'Zero-centred, still saturates'],
  ['ReLU', 'max(0,x)', '[0,∞)', 'CNNs, MLPs', 'Cheap, sparse; "dying ReLU" when stuck negative'],
  ['Leaky ReLU / PReLU', 'x if x&gt;0 else αx', 'ℝ', 'CNNs, GANs', 'Fixes dying ReLU'],
  ['ELU / SELU', 'smooth negative part', '(−α,∞)', 'Self-normalising nets', ''],
  ['GELU', 'x·Φ(x)', '≈(−0.17,∞)', 'BERT, GPT-2/3, ViT', 'Smooth, probabilistic gating'],
  ['SiLU / Swish', 'x·σ(x)', '≈(−0.28,∞)', 'EfficientNet; inside SwiGLU', ''],
  ['SwiGLU', '(xW)·SiLU(xV)', 'n/a', 'Llama, Mistral, Qwen, PaLM FFNs', 'Gated linear unit; better quality per FLOP'],
  ['Softmax', 'eˣⁱ/Σeˣʲ', 'simplex', 'Multi-class output, attention weights', 'Turns logits into probabilities'],
])}
`},

{ id: 'loss-functions', group: 'Foundations', title: 'Loss functions',
  tags: ['loss', 'cross entropy', 'mse', 'contrastive', 'triplet', 'focal', 'kl divergence', 'infonce'],
  summary: 'What the network is actually optimising. The right loss encodes the task, classification, regression, ranking, similarity.',
  related: ['backprop', 'embeddings', 'metrics'],
  body: `
${tbl(['Loss', 'Formula (sketch)', 'Task'], [
  ['MSE / L2', 'mean (y−ŷ)²', 'Regression; diffusion noise prediction'],
  ['MAE / L1, Huber', '|y−ŷ|; quadratic near 0', 'Robust regression'],
  ['Binary cross-entropy', '−[y log p + (1−y) log(1−p)]', 'Binary / multi-label'],
  ['Categorical cross-entropy', '−log p_true', 'Multi-class; <b>next-token prediction in LLMs</b>'],
  ['Focal loss', '−(1−p)^γ log p', 'Extreme imbalance (object detection)'],
  ['KL divergence', 'Σ p log(p/q)', 'Distillation, VAEs, RLHF penalty vs reference model'],
  ['Contrastive / InfoNCE', '−log e^{s⁺/τ} / Σ e^{s/τ}', 'Embedding models, CLIP (in-batch negatives)'],
  ['Triplet / margin', 'max(0, d(a,p) − d(a,n) + m)', 'Metric learning, face recognition'],
  ['Pairwise ranking (BPR, RankNet)', 'σ(s⁺ − s⁻)', 'Rerankers, recommenders'],
  ['DPO loss', '−log σ(β[log-ratio(chosen) − log-ratio(rejected)])', 'Preference alignment of LLMs'],
])}
<p><b>Perplexity</b> (the standard language-model metric) is just exp(mean cross-entropy per token): the effective number of choices the model is "unsure" between.</p>
`},

{ id: 'optimizers', group: 'Foundations', title: 'Optimizers: SGD, Momentum, RMSProp, Adam, AdamW',
  tags: ['optimizer', 'sgd', 'momentum', 'adam', 'adamw', 'rmsprop', 'learning rate schedule', 'warmup'],
  summary: 'How weights are updated from gradients. Watch four optimizers race on tricky loss surfaces.',
  related: ['gradient-descent', 'backprop', 'training-at-scale'],
  body: `
${v('optimizers')}
<div class="formula">SGD:       θ ← θ − η g
Momentum:  v ← βv + g;            θ ← θ − η v
RMSProp:   s ← ρs + (1−ρ)g²;      θ ← θ − η g/(√s + ε)
Adam:      m ← β₁m + (1−β₁)g;  s ← β₂s + (1−β₂)g²
           m̂ = m/(1−β₁ᵗ), ŝ = s/(1−β₂ᵗ);   θ ← θ − η m̂/(√ŝ + ε)
AdamW:     Adam + decoupled weight decay  θ ← θ − ηλθ</div>
${tbl(['Optimizer', 'Typical use'], [['SGD + momentum (Nesterov)', 'CNNs for vision; often best final accuracy with a tuned schedule'], ['Adam', 'Default for prototyping'], ['AdamW', 'Transformers / LLMs (β₂≈0.95, weight decay 0.1)'], ['Adafactor, Lion, Muon, Sophia, Shampoo', 'Memory-efficient or newer optimizers for large-scale training'], ['8-bit Adam (bitsandbytes)', 'Fine-tuning on limited GPU memory']])}
<h2>Schedules</h2><p>Linear <b>warm-up</b> (first ~1 to 5% of steps) prevents early instability with Adam; then cosine or linear decay to ~10% of peak. Gradient <b>clipping</b> (global norm 1.0) stops rare exploding updates.</p>
`},

{ id: 'dropout-normalization', group: 'Foundations', title: 'Normalisation & regularisation layers',
  tags: ['batchnorm', 'layernorm', 'rmsnorm', 'dropout', 'weight decay', 'residual', 'pre-norm'],
  summary: 'BatchNorm, LayerNorm, RMSNorm, dropout and residual connections: the tricks that make deep networks trainable.',
  related: ['transformer', 'cnn', 'regularization'],
  body: `
${tbl(['Layer', 'Normalises over', 'Where', 'Why'], [
  ['BatchNorm', 'Batch dimension, per channel', 'CNNs', 'Stabilises & speeds training; behaves differently at train vs eval'],
  ['LayerNorm', 'Features of each token/sample', 'Transformers, RNNs', 'Independent of batch size'],
  ['RMSNorm', 'Like LayerNorm without mean-centering', 'Llama, Mistral, most modern LLMs', 'Cheaper, same quality'],
  ['GroupNorm / InstanceNorm', 'Channel groups / single image', 'Small-batch vision, style transfer, diffusion U-Nets', ''],
])}
<ul><li><b>Dropout</b>: randomly zero activations with probability p during training (scale by 1/(1−p)); an implicit ensemble. Less used in large LLM pre-training (data is huge), common in fine-tuning and smaller nets.</li>
<li><b>Residual connections</b> (x + F(x)): give gradients a highway through depth, enabled 100+-layer ResNets and every Transformer.</li>
<li><b>Pre-norm vs post-norm</b>: modern Transformers normalise <i>before</i> each sub-layer (pre-norm) for stable deep training.</li>
<li><b>Weight decay</b>, early stopping, data augmentation, label smoothing, stochastic depth.</li></ul>
`},

{ id: 'vanishing-gradients', group: 'Foundations', title: 'Vanishing & exploding gradients, initialisation',
  tags: ['vanishing gradients', 'exploding gradients', 'xavier', 'he init', 'gradient clipping'],
  summary: 'Why deep and recurrent networks were hard to train, and the fixes: careful init, ReLU, normalisation, residuals, gates, clipping.',
  related: ['rnn-lstm', 'activations', 'dropout-normalization', 'backprop'],
  body: `
${v('vanishing')}
<p>Backprop multiplies one Jacobian per layer (or per timestep). If their typical magnitude is &lt; 1 the product shrinks exponentially; &gt; 1 it explodes.</p>
${tbl(['Fix', 'How it helps'], [
  ['Xavier/Glorot init (Var = 2/(in+out))', 'Keeps activation variance constant for tanh/sigmoid'],
  ['He/Kaiming init (Var = 2/in)', 'Same for ReLU'],
  ['ReLU-family activations', 'Gradient 1 in the active region'],
  ['Normalisation layers', 'Keep activations in a healthy range'],
  ['Residual connections', 'Identity path: gradient flows unchanged'],
  ['Gated cells (LSTM/GRU)', 'Additive cell-state updates'],
  ['Gradient clipping', 'Caps exploding updates'],
])}
`},

{ id: 'training-at-scale', group: 'Foundations', title: 'Training at scale: mixed precision & parallelism',
  tags: ['mixed precision', 'bf16', 'ddp', 'fsdp', 'zero', 'tensor parallel', 'pipeline parallel', 'gradient accumulation', 'checkpointing'],
  summary: 'How models that don\'t fit on one GPU get trained: precision tricks, gradient accumulation, data/tensor/pipeline parallelism, ZeRO/FSDP.',
  related: ['optimizers', 'pretraining', 'quantization'],
  body: `
<h2>Memory budget for training (per parameter, mixed precision + Adam)</h2>
<div class="formula">weights bf16 (2 B) + gradients (2 B) + fp32 master weights (4 B) + Adam m, v (8 B) ≈ 16 bytes/param
7B model → ~112 GB before activations → does not fit on one 80 GB GPU without sharding</div>
${tbl(['Technique', 'What it splits / saves'], [
  ['Mixed precision (bf16/fp16, fp8)', 'Faster matmuls on tensor cores, half the activation memory'],
  ['Gradient accumulation', 'Simulate big batches with several small forward/backward passes'],
  ['Activation checkpointing', 'Store fewer activations, recompute in backward (~30% more compute)'],
  ['Data parallel (DDP)', 'Each GPU has a full model copy, different data; all-reduce gradients'],
  ['ZeRO 1/2/3 · FSDP', 'Shard optimizer states → gradients → parameters across GPUs'],
  ['Tensor parallel', 'Split individual matrices across GPUs (Megatron-style), needs fast NVLink'],
  ['Pipeline parallel', 'Different layers on different GPUs, micro-batches flow through'],
  ['Sequence / context parallel', 'Split very long sequences across GPUs (ring attention)'],
  ['Expert parallel', 'Different MoE experts on different GPUs'],
])}
<p>Large LLM runs combine these as "3D/4D parallelism". Tools: PyTorch FSDP2, DeepSpeed, Megatron-LM, JAX/XLA sharding, plus Hugging Face Accelerate for convenience.</p>
`},

/* ====================== Architectures ====================== */
{ id: 'cnn', group: 'Architectures', title: 'Convolutional Neural Networks',
  tags: ['cnn', 'convolution', 'kernel', 'stride', 'padding', 'pooling', 'receptive field', 'feature map'],
  summary: 'Small learned filters slide over the input sharing weights, exploiting locality and translation equivariance in images, audio and more.',
  related: ['cnn-architectures', 'vision-tasks', 'vit-multimodal'],
  body: `
${v('conv')}
<h2>Building blocks</h2>
${tbl(['Block', 'Role'], [
  ['Convolution (k×k, C_in→C_out)', 'Detect local patterns; params = k·k·C_in·C_out + C_out (independent of image size)'],
  ['Stride / padding', 'Control output size: ⌊(N + 2p − k)/s⌋ + 1'],
  ['Pooling (max/avg)', 'Downsample, add small translation invariance'],
  ['1×1 convolution', 'Mix channels cheaply (bottlenecks)'],
  ['Depthwise-separable conv', 'Per-channel spatial conv + 1×1: ~8 to 9× fewer FLOPs (MobileNet)'],
  ['Dilated conv', 'Larger receptive field without more params'],
  ['Global average pooling + linear', 'Classification head'],
])}
<p><b>Feature hierarchy</b>: early layers detect edges and colours, middle layers textures and parts, deep layers whole objects. The <b>receptive field</b> grows with depth.</p>
${code('python', `import torch.nn as nn
block = nn.Sequential(
    nn.Conv2d(3, 32, kernel_size=3, padding=1, bias=False),  # bias redundant before BatchNorm
    nn.BatchNorm2d(32), nn.ReLU(inplace=True),
    nn.Conv2d(32, 64, 3, padding=1, stride=2, bias=False),   # stride 2 halves H and W instead of pooling
    nn.BatchNorm2d(64), nn.ReLU(inplace=True),
    nn.AdaptiveAvgPool2d(1), nn.Flatten(), nn.Linear(64, 10))`)}
`},

{ id: 'cnn-architectures', group: 'Architectures', title: 'Landmark vision architectures',
  tags: ['lenet', 'alexnet', 'vgg', 'resnet', 'inception', 'efficientnet', 'convnext', 'mobilenet', 'unet'],
  summary: 'From LeNet to ConvNeXt: the ideas each landmark model introduced.',
  related: ['cnn', 'vit-multimodal', 'vision-tasks'],
  body: `
${tbl(['Model (year)', 'Key idea'], [
  ['LeNet-5 (1998)', 'Conv + pool + FC for digit recognition'],
  ['AlexNet (2012)', 'Deep CNN on GPUs, ReLU, dropout, started the deep learning wave on ImageNet'],
  ['VGG (2014)', 'Stacks of 3×3 convs; depth matters'],
  ['GoogLeNet/Inception (2014)', 'Parallel multi-scale branches, 1×1 bottlenecks'],
  ['ResNet (2015)', 'Residual connections → 152+ layers trainable'],
  ['DenseNet (2017)', 'Each layer receives all previous feature maps'],
  ['MobileNet / EfficientNet (2017 to 19)', 'Depthwise-separable convs; compound scaling of depth/width/resolution'],
  ['U-Net (2015)', 'Encoder-decoder with skip connections for segmentation; later the backbone of diffusion models'],
  ['ViT (2020)', 'Pure Transformer on image patches; see <a href="#/t/vit-multimodal">ViT & multimodal</a>'],
  ['ConvNeXt (2022)', 'Modernised CNN matching ViTs by borrowing their design choices'],
])}
`},

{ id: 'vision-tasks', group: 'Architectures', title: 'Computer vision tasks: detection, segmentation & more',
  tags: ['object detection', 'yolo', 'segmentation', 'sam', 'faster rcnn', 'detr', 'ocr', 'pose'],
  summary: 'Beyond classification: where things are (detection), which pixels belong to what (segmentation), and reading text (OCR).',
  related: ['cnn', 'vit-multimodal', 'multimodal-rag'],
  body: `
${tbl(['Task', 'Output', 'Representative models'], [
  ['Classification', 'Label per image', 'ResNet, EfficientNet, ViT'],
  ['Object detection', 'Boxes + labels', 'Faster R-CNN (two-stage), YOLO family (one-stage, real-time), DETR / RT-DETR (Transformer)'],
  ['Semantic segmentation', 'Class per pixel', 'U-Net, DeepLab, SegFormer'],
  ['Instance / panoptic segmentation', 'Mask per object', 'Mask R-CNN, Mask2Former'],
  ['Promptable segmentation', 'Mask from a click/box/text', 'Segment Anything (SAM 2)'],
  ['Open-vocabulary detection', 'Boxes for any text label', 'Grounding DINO, OWL-ViT'],
  ['OCR & document AI', 'Text + layout', 'Tesseract, PaddleOCR, Donut, LayoutLM, vision-language models'],
  ['Pose / keypoints', 'Skeleton', 'OpenPose, ViTPose'],
  ['Depth / 3-D', 'Depth map, point cloud', 'Depth Anything, NeRF, Gaussian splatting'],
])}
<p>Detection metrics: <b>IoU</b> (intersection over union of boxes) and <b>mAP</b> averaged over IoU thresholds. Non-maximum suppression removes duplicate boxes.</p>
<div class="callout"><b>Link to RAG</b>Document parsing for RAG relies on these models: layout detection finds tables/figures, OCR reads scans, and vision-language models describe charts; see <a href="#/t/document-parsing">document parsing</a>.</div>
`},

{ id: 'rnn-lstm', group: 'Architectures', title: 'Recurrent networks: RNN, LSTM, GRU, seq2seq',
  tags: ['rnn', 'lstm', 'gru', 'seq2seq', 'encoder decoder', 'bptt', 'sequence'],
  summary: 'Process sequences step by step with a hidden state. LSTMs/GRUs add gates to remember over long spans, before attention took over.',
  related: ['vanishing-gradients', 'attention', 'transformer', 'beyond-transformers'],
  body: `
${v('vanishing')}
<div class="formula">Vanilla RNN:  hₜ = tanh(W_h hₜ₋₁ + W_x xₜ + b)
LSTM:  fₜ = σ(·) forget   iₜ = σ(·) input   oₜ = σ(·) output   c̃ₜ = tanh(·)
       cₜ = fₜ ⊙ cₜ₋₁ + iₜ ⊙ c̃ₜ        ← additive memory path
       hₜ = oₜ ⊙ tanh(cₜ)
GRU:   merges forget/input into an update gate zₜ, adds reset gate rₜ (fewer params)</div>
<h2>Sequence-to-sequence</h2>
${flow(['Encoder RNN', 'reads source', 'a'], '>', ['Context vector', 'fixed-size bottleneck', 'b'], '>', ['Decoder RNN', 'generates target', 'c'])}
<p>The fixed-size bottleneck hurt long sentences; <b>Bahdanau attention (2014)</b> let the decoder look back at all encoder states: the seed of the Transformer.</p>
${pc(['Natural for streaming, constant memory per step', 'Still used on edge devices and small time-series'], ['Sequential → no parallelism across time during training', 'Long-range dependencies still hard', 'Largely replaced by Transformers / state-space models'])}
`},

{ id: 'attention', group: 'Architectures', title: 'Attention & self-attention',
  tags: ['attention', 'self-attention', 'qkv', 'multi-head', 'causal mask', 'scaled dot product', 'gqa', 'flash attention'],
  summary: 'Each token builds its new representation as a weighted mix of all other tokens, with weights from query-key similarity.',
  related: ['transformer', 'kv-cache', 'rnn-lstm', 'context-window'],
  body: `
${v('attention')}
<div class="formula">Q = XW_Q,  K = XW_K,  V = XW_V
Attention(Q,K,V) = softmax( QKᵀ / √d_k  + M ) · V        M = −∞ above diagonal for causal (decoder) models
MultiHead = Concat(head₁ … head_h) W_O       each head has its own W_Q, W_K, W_V</div>
<ul><li><b>Why √d_k</b>: dot products grow with dimension; scaling keeps softmax out of its saturated, tiny-gradient regime.</li>
<li><b>Multiple heads</b> attend to different relations (syntax, coreference, position), like the toy heads above.</li>
<li><b>Cost</b>: O(n²·d) time and O(n²) memory in sequence length n: the core reason long context is expensive.</li></ul>
${tbl(['Variant', 'Idea', 'Used by'], [
  ['Multi-head (MHA)', 'h query, key and value heads', 'Original Transformer, BERT, GPT-2'],
  ['Multi-query (MQA)', 'Many query heads share 1 K/V head', 'PaLM, Falcon, tiny KV cache'],
  ['Grouped-query (GQA)', 'Query heads share G K/V groups', 'Llama 2/3 70B, Mistral, Qwen: the standard'],
  ['Multi-head latent (MLA)', 'Compress K/V into a low-rank latent', 'DeepSeek-V2/V3'],
  ['Sliding-window / local', 'Attend to last w tokens only', 'Mistral 7B, Gemma (interleaved)'],
  ['FlashAttention 1 to 3', 'Same math, IO-aware tiling in GPU SRAM; never materialises n×n matrix', 'Everywhere'],
  ['Linear / sparse attention', 'Approximate softmax attention below O(n²)', 'Research; some long-context models'],
  ['Cross-attention', 'Q from one sequence, K/V from another', 'Encoder-decoder, diffusion text conditioning'],
])}
${code('python', `import torch, torch.nn.functional as F, math

def self_attention(x, Wq, Wk, Wv, causal=True):
    # x: (batch, seq, d_model)
    q, k, v = x @ Wq, x @ Wk, x @ Wv
    scores = q @ k.transpose(-2, -1) / math.sqrt(q.size(-1))     # (batch, seq, seq)
    if causal:
        n = x.size(1)
        mask = torch.triu(torch.ones(n, n, dtype=torch.bool), diagonal=1)
        scores = scores.masked_fill(mask, float("-inf"))           # no peeking at future tokens
    return F.softmax(scores, dim=-1) @ v

# In practice call the fused kernel (FlashAttention under the hood when available):
# F.scaled_dot_product_attention(q, k, v, is_causal=True)`)}
`},

{ id: 'transformer', group: 'Architectures', title: 'The Transformer',
  tags: ['transformer', 'encoder', 'decoder', 'positional encoding', 'rope', 'ffn', 'bert', 'gpt', 't5'],
  summary: '"Attention Is All You Need" (2017): stacks of self-attention + feed-forward blocks with residuals and normalisation. The backbone of modern AI.',
  related: ['attention', 'llm-architecture', 'tokenization', 'embeddings'],
  body: `
<div class="diagram col">
${flow(['Tokens', 'ids', 'a'], '>', ['Embedding + position', 'RoPE / learned / sinusoidal', 'b'], '>', ['× N blocks', 'see below', 'c'], '>', ['Final norm', '', 'd'], '>', ['LM head', 'logits over vocab', 'e'])}
${flow(['x', '', ''], '>', ['RMSNorm', '', 'a'], '>', ['Multi-head self-attention', '(causal for decoders)', 'b'], '>', ['+ residual', '', ''], '>', ['RMSNorm', '', 'a'], '>', ['FFN / SwiGLU', '≈ 4× width, or MoE experts', 'c'], '>', ['+ residual', '', ''])}
</div>
<h2>Three families</h2>
${tbl(['Family', 'Attention', 'Pre-training objective', 'Examples', 'Best at'], [
  ['Encoder-only', 'Bidirectional', 'Masked language modelling', 'BERT, RoBERTa, DeBERTa, ModernBERT', 'Classification, NER, <b>embeddings & rerankers</b>'],
  ['Decoder-only', 'Causal', 'Next-token prediction', 'GPT, Llama, Claude, Mistral, Qwen, Gemma', 'Generation, chat, reasoning: the LLM default'],
  ['Encoder-decoder', 'Bi (enc) + causal & cross (dec)', 'Span corruption / denoising', 'T5, BART, Whisper', 'Translation, summarisation, speech-to-text'],
])}
<h2>Position information</h2>
<ul><li><b>Sinusoidal</b> (original), <b>learned absolute</b> (GPT-2, BERT).</li><li><b>RoPE</b>: rotary embeddings rotate Q and K by position-dependent angles so attention depends on relative distance; extended to long context with scaling tricks (NTK, YaRN). Used by Llama, Qwen, Mistral.</li><li><b>ALiBi</b>: linear distance penalty on attention scores.</li></ul>
<h2>Where the parameters live</h2>
<p>Per block ≈ 4d² (attention projections) + 8d² (FFN with 4× expansion; ~3×(8/3)d² for SwiGLU) → ≈ 12·L·d² total. A 32-layer, d=4096 model ≈ 6.4B parameters in blocks plus embeddings.</p>
`},

{ id: 'autoencoders', group: 'Architectures', title: 'Autoencoders & VAEs',
  tags: ['autoencoder', 'vae', 'latent space', 'reparameterization', 'vq-vae', 'representation learning'],
  summary: 'Compress the input to a small latent code and reconstruct it. VAEs make the latent space smooth and sampleable.',
  related: ['diffusion', 'gans', 'anomaly-detection', 'embeddings'],
  body: `
${flow(['Input x', '', 'a'], '>', ['Encoder', 'q(z|x)', 'b'], '>', ['Latent z', 'bottleneck', 'c'], '>', ['Decoder', 'p(x|z)', 'b'], '>', ['Reconstruction x̂', '', 'a'])}
<div class="formula">Autoencoder loss: ‖x − x̂‖²
VAE loss (ELBO):  E_q[−log p(x|z)] + KL( q(z|x) ‖ N(0, I) )
Reparameterisation trick: z = μ + σ ⊙ ε,  ε ~ N(0, I)   → gradients flow through μ and σ</div>
${tbl(['Variant', 'Use'], [['Undercomplete AE', 'Compression, anomaly detection'], ['Denoising AE', 'Robust features (input corrupted, reconstruct clean)'], ['Sparse AE', 'Interpretable features, sparse autoencoders are now a key tool in LLM interpretability'], ['VAE', 'Generative modelling, smooth latent interpolation'], ['VQ-VAE', 'Discrete latent codes; image/audio tokenizers for generative models'], ['Latent diffusion\'s VAE', 'Compresses images 8× per side so diffusion runs in latent space (Stable Diffusion)']])}
`},

{ id: 'gans', group: 'Architectures', title: 'Generative Adversarial Networks',
  tags: ['gan', 'generator', 'discriminator', 'stylegan', 'mode collapse', 'adversarial'],
  summary: 'A generator tries to fool a discriminator; the discriminator tries to tell real from fake. The game produces sharp samples.',
  related: ['diffusion', 'autoencoders'],
  body: `
${flow(['Noise z', '', 'a'], '>', ['Generator G', 'fake x̃ = G(z)', 'b'], '>', ['Discriminator D', 'real or fake?', 'c'], '>', ['Loss', 'updates both', 'd'])}
<div class="formula">min_G max_D  E_x[log D(x)] + E_z[log(1 − D(G(z)))]</div>
<ul><li><b>Failure modes</b>: mode collapse (G produces few variants), non-convergence, vanishing gradients when D wins too easily.</li><li><b>Fixes</b>: Wasserstein loss + gradient penalty (WGAN-GP), spectral normalisation, progressive growing.</li><li><b>Landmarks</b>: DCGAN, CycleGAN (unpaired translation), StyleGAN 1 to 3 (photorealistic faces), GigaGAN.</li></ul>
<p>Diffusion models overtook GANs for most image generation (more stable training, better diversity), but GAN-style adversarial losses survive in fast distilled samplers, super-resolution and audio vocoders.</p>
`},

{ id: 'diffusion', group: 'Architectures', title: 'Diffusion models',
  tags: ['diffusion', 'ddpm', 'stable diffusion', 'latent diffusion', 'score matching', 'flow matching', 'classifier-free guidance', 'dit'],
  summary: 'Learn to reverse a gradual noising process. Start from pure noise, denoise step by step into an image, audio, video, or text.',
  related: ['autoencoders', 'gans', 'vit-multimodal'],
  body: `
${v('diffusion')}
<div class="formula">Forward:  q(x_t | x_0) = N( √ᾱ_t x_0 , (1 − ᾱ_t) I )
Train:    sample t, ε;  x_t = √ᾱ_t x_0 + √(1−ᾱ_t) ε;   minimise ‖ε − ε_θ(x_t, t, c)‖²
Sample:   x_T ~ N(0,I) → iteratively denoise to x_0     (DDPM ~1000 steps; DDIM/DPM-Solver 20 to 50; distilled 1 to 4)</div>
${tbl(['Concept', 'Meaning'], [
  ['Latent diffusion', 'Run diffusion in a compressed VAE latent (Stable Diffusion), far cheaper than pixels'],
  ['Conditioning', 'Text via cross-attention from a text encoder (CLIP/T5); also images, depth, pose (ControlNet)'],
  ['Classifier-free guidance', 'Mix conditional and unconditional predictions: ε = ε_u + w(ε_c − ε_u); w ≈ 3 to 8 trades diversity for prompt adherence'],
  ['Backbone', 'U-Net (SD 1.x/2, SDXL) → Diffusion Transformers (DiT: SD3, FLUX, Sora-style video models)'],
  ['Flow matching / rectified flow', 'Learn a velocity field along straight noise→data paths; fewer steps (SD3, FLUX)'],
  ['Distillation', 'Consistency models, LCM, adversarial distillation → 1 to 4 step generation'],
])}
`},

{ id: 'gnn', group: 'Architectures', title: 'Graph Neural Networks',
  tags: ['gnn', 'gcn', 'graphsage', 'gat', 'message passing', 'graph'],
  summary: 'Neural networks on graphs: each node updates its representation by aggregating messages from its neighbours.',
  related: ['graph-db', 'graph-rag', 'attention'],
  body: `
<div class="formula">Message passing (one layer):
h_v′ = UPDATE( h_v , AGGREGATE{ MESSAGE(h_v, h_u, e_uv) : u ∈ N(v) } )
GCN:  H′ = σ( D^−½ (A+I) D^−½ H W )</div>
${tbl(['Model', 'Aggregation'], [['GCN', 'Normalised sum of neighbours'], ['GraphSAGE', 'Sampled neighbours, mean/max/LSTM, scales to huge graphs'], ['GAT', 'Attention weights over neighbours'], ['GIN', 'Sum + MLP; maximally expressive among message-passing GNNs'], ['Graph Transformers', 'Global attention + structural encodings']])}
<p>Tasks: node classification (fraud accounts), link prediction (recommendations, knowledge-graph completion), graph classification (molecules, drug discovery). Pitfalls: over-smoothing with many layers, neighbourhood explosion (use sampling).</p>
`},

{ id: 'vit-multimodal', group: 'Architectures', title: 'Vision Transformers, CLIP & multimodal models',
  tags: ['vit', 'clip', 'multimodal', 'vision language model', 'vlm', 'contrastive', 'siglip', 'image embeddings'],
  summary: 'Images as sequences of patches, contrastive image-text training, and how LLMs learned to see.',
  related: ['transformer', 'multimodal-rag', 'embeddings', 'vision-tasks'],
  body: `
<h2>Vision Transformer (ViT)</h2>
${flow(['Image 224×224', '', 'a'], '>', ['16×16 patches', '196 "tokens"', 'b'], '>', ['Linear projection + position', '', 'c'], '>', ['Transformer encoder', '', 'd'], '>', ['[CLS] → class', '', 'e'])}
<h2>CLIP, contrastive language-image pre-training</h2>
<p>An image encoder and a text encoder are trained on hundreds of millions of image-caption pairs so that matching pairs have high cosine similarity and non-matching pairs (the rest of the batch) low, using the <b>InfoNCE</b> loss. The result: a shared embedding space enabling zero-shot classification ("a photo of a {label}") and text-to-image search. Successors: SigLIP (sigmoid loss), EVA-CLIP.</p>
<h2>Vision-language models (VLMs)</h2>
${flow(['Image', '', 'a'], '>', ['Vision encoder', 'ViT / SigLIP', 'b'], '>', ['Projector', 'MLP / Q-Former maps to token space', 'c'], '>', ['LLM', 'image tokens + text tokens', 'd'])}
<p>Examples: LLaVA, Qwen-VL, InternVL, Pixtral, plus natively multimodal frontier models (Claude, GPT, Gemini) that read documents, charts and screenshots, and power <a href="#/t/multimodal-rag">multimodal RAG</a> and computer-use agents.</p>
`},

{ id: 'audio-models', group: 'Architectures', title: 'Speech & audio models',
  tags: ['speech', 'asr', 'whisper', 'tts', 'audio', 'wav2vec', 'spectrogram', 'voice agent'],
  summary: 'Speech recognition, text-to-speech, and speech-to-speech models behind voice agents.',
  related: ['transformer', 'websocket', 'vit-multimodal'],
  body: `
${tbl(['Task', 'How', 'Examples'], [
  ['Feature extraction', 'Waveform → log-mel spectrogram (an "image" of frequencies over time)', 'n/a'],
  ['Speech-to-text (ASR)', 'Encoder-decoder Transformer on spectrograms, or CTC models', 'Whisper, wav2vec 2.0, Conformer, Parakeet'],
  ['Text-to-speech (TTS)', 'Text → acoustic tokens/mel → vocoder waveform', 'VITS, XTTS, neural codec LMs'],
  ['Audio tokenizers', 'Neural codecs compress audio to discrete tokens', 'EnCodec, SoundStream, Mimi'],
  ['Speech-to-speech', 'One model listens and speaks, with low latency and interruptions', 'Realtime voice model APIs'],
])}
<p><b>Voice agent pipeline</b>: VAD (voice activity detection) → streaming ASR → LLM (+tools/RAG) → streaming TTS, over WebSocket/WebRTC; target &lt; ~800 ms response latency. End-to-end speech models cut latency further but are harder to control.</p>
`},

{ id: 'beyond-transformers', group: 'Architectures', title: 'Beyond Transformers: state-space models, Mamba, hybrids',
  tags: ['mamba', 'ssm', 'state space', 'rwkv', 'linear attention', 'hybrid', 'jamba'],
  summary: 'Architectures that process sequences in linear time with a recurrent state, and hybrids that mix them with attention.',
  related: ['rnn-lstm', 'attention', 'context-window'],
  body: `
${tbl(['Architecture', 'Idea', 'Trade-off'], [
  ['S4 / structured SSMs', 'Linear state-space recurrence computed as a long convolution in training', 'Linear time; weaker at precise recall'],
  ['Mamba / Mamba-2', 'Selective SSM: input-dependent state updates, hardware-aware scan', 'Fast inference, constant memory per token'],
  ['RWKV', 'RNN-style linear attention trainable in parallel', 'Constant-memory inference'],
  ['RetNet, xLSTM, Hyena', 'Retention, modernised LSTM, long convolutions', 'Research alternatives'],
  ['Hybrids', 'Mostly SSM/linear layers + a few attention layers', 'Jamba, Zamba, several 2025 to 26 open models: long context cheaply with good recall'],
])}
<p>Pure attention keeps a growing KV cache (perfect recall of any earlier token); recurrent models compress history into a fixed-size state (cheap, but lossy). Hybrids aim for the best of both.</p>
`},

{ id: 'transfer-learning', group: 'Architectures', title: 'Transfer learning, fine-tuning & distillation',
  tags: ['transfer learning', 'fine-tuning', 'feature extraction', 'distillation', 'pretrained', 'peft'],
  summary: 'Start from a model pre-trained on huge data and adapt it: the default way to build anything with deep learning today.',
  related: ['peft-lora', 'fine-tuning-llm', 'embeddings'],
  body: `
${tbl(['Strategy', 'What trains', 'Data needed', 'When'], [
  ['Zero-shot / prompting', 'Nothing', 'None', 'Model already capable'],
  ['Feature extraction / linear probe', 'Only a new head on frozen embeddings', 'Hundreds', 'Classification on top of embeddings'],
  ['Partial fine-tuning', 'Top layers + head', 'Thousands', 'Moderate domain shift'],
  ['Full fine-tuning', 'Everything', 'Thousands-millions', 'Large shift, enough compute'],
  ['Parameter-efficient (LoRA, adapters)', '&lt;1% extra params', 'Hundreds-thousands', 'LLMs on limited hardware; see <a href="#/t/peft-lora">LoRA</a>'],
  ['Knowledge distillation', 'Small student mimics a teacher\'s soft outputs (KL on logits / generated data)', 'Teacher outputs', 'Cheaper deployment'],
])}
<div class="callout"><b>Practical tips</b>Lower learning rate than training from scratch (1e-5 to 1e-4), discriminative LRs per layer group, freeze early then unfreeze, watch for catastrophic forgetting, always compare with a prompted/zero-shot baseline.</div>
`},
]);
})();
