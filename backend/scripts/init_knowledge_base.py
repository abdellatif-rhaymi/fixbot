#!/usr/bin/env python3
"""
Script d'initialisation de la base de connaissances
"""
import asyncio
import sys
from pathlib import Path

# Détection chemin projet
SCRIPT_DIR = Path(__file__).parent.resolve()  # backend/scripts/
BACKEND_DIR = SCRIPT_DIR.parent  # backend/
PROJECT_ROOT = BACKEND_DIR.parent  # fixbot-project/

# Ajout backend au path Python
sys.path.insert(0, str(BACKEND_DIR))

from app.rag.document_processor import DocumentProcessor, BatchDocumentLoader
from app.rag.rag_orchestrator import RAGOrchestrator
from app.rag.models import KnowledgeSource


# Configuration chemins
DOCS_PATH = PROJECT_ROOT / "docs_simulation"  # ← Chemin vers données
CHROMA_PATH = BACKEND_DIR / "data" / "chroma_db"  # ← Stockage vectoriel dans backend/


async def main():
    """Initialise la base de connaissances"""
    print("🔧 Initialisation FixBot Knowledge Base")
    print(f"📁 Documents source: {DOCS_PATH}")
    print(f"💾 Stockage Chroma: {CHROMA_PATH}")
    print("=" * 50)
    
    # Création dossier data si inexistant
    CHROMA_PATH.mkdir(parents=True, exist_ok=True)
    
    # Vérification existence
    if not DOCS_PATH.exists():
        print(f"❌ ERREUR: Dossier {DOCS_PATH} introuvable!")
        print("Créez-le avec: mkdir -p docs_simulation/{technical,kb,tickets,enterprise}")
        sys.exit(1)
    
    processor = DocumentProcessor()
    loader = BatchDocumentLoader(processor)
    orchestrator = RAGOrchestrator()
    
    # ... reste du script identique ...
    all_chunks = []
    
    # 1. Documentation Technique
    print("\n📚 Chargement Documentation Technique...")
    tech_chunks = await loader.load_directory(
        base_path / "technical",
        KnowledgeSource.DOCUMENTATION
    )
    all_chunks.extend(tech_chunks)
    
    # 2. Knowledge Base
    print("\n📖 Chargement Knowledge Base...")
    kb_chunks = await loader.load_directory(
        base_path / "kb",
        KnowledgeSource.KNOWLEDGE_BASE
    )
    all_chunks.extend(kb_chunks)
    
    # 3. Tickets (JSON)
    print("\n🎫 Chargement Tickets...")
    tickets_path = base_path / "tickets"
    if tickets_path.exists():
        for json_file in tickets_path.glob("*.json"):
            chunks = processor.process_json_file(
                json_file,
                KnowledgeSource.TICKETS
            )
            all_chunks.extend(chunks)
            print(f"  ✓ {json_file.name}: {len(chunks)} tickets")
    
    # 4. Enterprise Data (JSON)
    print("\n🏢 Chargement Enterprise Data...")
    enterprise_path = base_path / "enterprise"
    if enterprise_path.exists():
        for json_file in enterprise_path.glob("*.json"):
            chunks = processor.process_json_file(
                json_file,
                KnowledgeSource.ENTERPRISE_DATA
            )
            all_chunks.extend(chunks)
            print(f"  ✓ {json_file.name}: {len(chunks)} entrées")
    
    # Indexation
    print(f"\n🚀 Indexation de {len(all_chunks)} chunks...")
    await orchestrator.index_documents(all_chunks)
    
    # Stats finales
    stats = await orchestrator.get_stats()
    print("\n📊 Statistiques finales:")
    for key, value in stats.items():
        print(f"  {key}: {value}")
    
    print("\n✅ Base de connaissances initialisée avec succès!")


if __name__ == "__main__":
    asyncio.run(main())