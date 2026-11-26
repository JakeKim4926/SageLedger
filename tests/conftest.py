"""프로젝트 루트를 import 경로에 넣는다 (SageLedger 패키지가 설치형이 아님)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
