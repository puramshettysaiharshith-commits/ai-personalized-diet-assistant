"""
Real PyTorch / HuggingFace food classification pipeline using a pretrained Vision Transformer
fine-tuned on Food-101 (`nateraw/food`).

Pipeline steps:
1. Validate and decode uploaded bytes via Pillow (RGB conversion).
2. Preprocess image with AutoImageProcessor (resize, center-crop, normalize).
3. Run PyTorch inference under torch.inference_mode().
4. Apply softmax to obtain calibrated probability scores and top-K candidates.
5. Return prediction + uncertainty disclaimer (visual estimates are never exact lab measurements).
"""

import io
import os
from typing import Any, Dict, List
from PIL import Image

MODEL_ID = os.getenv("FOOD_MODEL_ID", "nateraw/food")


class FoodClassifierPipeline:
    def __init__(self, model_id: str = MODEL_ID):
        self.model_id = model_id
        self._processor = None
        self._model = None

    def _lazy_load(self):
        if self._model is not None and self._processor is not None:
            return
        import torch
        from transformers import AutoImageProcessor, AutoModelForImageClassification

        self._processor = AutoImageProcessor.from_pretrained(self.model_id)
        self._model = AutoModelForImageClassification.from_pretrained(self.model_id)
        self._model.eval()
        self._device = "cuda" if torch.cuda.is_available() else "cpu"
        self._model.to(self._device)

    def predict(self, image_bytes: bytes, top_k: int = 4) -> Dict[str, Any]:
        import torch

        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        self._lazy_load()

        inputs = self._processor(images=image, return_tensors="pt")
        inputs = {k: v.to(self._device) for k, v in inputs.items()}

        with torch.inference_mode():
            logits = self._model(**inputs).logits
            probs = torch.nn.functional.softmax(logits, dim=-1)[0]
            top_probs, top_indices = torch.topk(probs, k=min(top_k, probs.shape[0]))

        id2label = self._model.config.id2label
        candidates: List[Dict[str, Any]] = []
        for score, idx in zip(top_probs.tolist(), top_indices.tolist()):
            raw_label = id2label[int(idx)]
            readable = raw_label.replace("_", " ").title()
            candidates.append({"label": readable, "raw_label": raw_label, "confidence": round(score, 4)})

        primary = candidates[0]
        return {
            "predicted_food": primary["label"],
            "confidence": primary["confidence"],
            "alternatives": candidates[1:],
            "model_id": self.model_id,
            "estimation_note": (
                "Predicted using a pretrained Food-101 ViT classifier. A single photograph cannot "
                "verify exact portion weight, cooking oil volume, or hidden ingredients."
            ),
        }


classifier = FoodClassifierPipeline()
