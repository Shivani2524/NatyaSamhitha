import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from ai_core.db import execute_query

res = execute_query("SELECT id, shloka_iast, sanskrit, explanation, translation FROM shlokas WHERE shloka_iast ILIKE '%kalā%' OR sanskrit ILIKE '%kalā%' OR explanation ILIKE '%kalā%' OR translation ILIKE '%kalā%'")
print("FOUND:", len(res) if res else 0)
if res:
    for r in res[:5]:
        print("ID:", r['id'])
        print("IAST:", r['shloka_iast'][:100])
        print("SANSKRIT:", r['sanskrit'][:100])
        print("EXPLANATION:", r['explanation'][:100] if r['explanation'] else 'None')
        print("TRANSLATION:", r['translation'][:100] if r['translation'] else 'None')
        print("-" * 50)
