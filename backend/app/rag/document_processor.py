"""
Traitement et chunking des documents sources
Supporte Markdown, JSON, et texte brut
"""
import json
import re
import hashlib
import logging
from pathlib import Path
from typing import List, Iterator, Dict, Any
from datetime import datetime

from app.rag.models import DocumentChunk, KnowledgeSource
from app.rag.config import rag_config, SOURCE_CONFIG


logger = logging.getLogger(__name__)


class DocumentProcessor:
    """
    Processeur de documents pour le RAG
    Gère le chunking intelligent et l'extraction de métadonnées
    """
    
    def __init__(self):
        self.chunk_configs = SOURCE_CONFIG
    
    def process_markdown_file(
        self,
        file_path: Path,
        source: KnowledgeSource
    ) -> List[DocumentChunk]:
        """
        Traite un fichier Markdown
        Extraction structure (titres, sections, code blocks)
        """
        content = file_path.read_text(encoding='utf-8')
        
        # Extraction métadonnées du frontmatter si présent
        metadata = self._extract_frontmatter(content)
        
        # Chunking par sections (titres ##)
        sections = self._split_by_headers(content)
        
        chunks = []
        config = self.chunk_configs.get(source.value, {})
        chunk_size = config.get("chunk_size", 1000)
        overlap = config.get("chunk_overlap", 200)
        
        for section_title, section_content in sections:
            # Chunking de la section
            section_chunks = self._chunk_text(
                section_content,
                chunk_size=chunk_size,
                overlap=overlap
            )
            
            for i, chunk_text in enumerate(section_chunks):
                chunk_id = self._generate_chunk_id(
                    file_path.stem,
                    section_title,
                    i
                )
                
                chunk = DocumentChunk(
                    id=chunk_id,
                    content=f"{section_title}\n\n{chunk_text}" if section_title else chunk_text,
                    source=source,
                    title=metadata.get("title") or file_path.stem,
                    url=str(file_path),
                    author=metadata.get("author"),
                    created_at=metadata.get("created_at"),
                    metadata={
                        "section": section_title,
                        "chunk_index": i,
                        "total_chunks": len(section_chunks),
                        "file_type": "markdown",
                        **metadata
                    }
                )
                chunks.append(chunk)
        
        logger.info(f"Fichier {file_path.name}: {len(chunks)} chunks générés")
        return chunks
    
    def process_json_file(
        self,
        file_path: Path,
        source: KnowledgeSource,
        content_field: str = "content",
        id_field: str = "id"
    ) -> List[DocumentChunk]:
        """
        Traite fichier JSON (tickets, logs, etc.)
        """
        data = json.loads(file_path.read_text(encoding='utf-8'))
        
        # Supporte liste ou objet unique
        items = data if isinstance(data, list) else [data]
        
        chunks = []
        config = self.chunk_configs.get(source.value, {})
        
        for item in items:
            # Construction texte à partir de champs pertinents
            if isinstance(item, dict):
                text_parts = []
                
                # Champs prioritaires selon source
                if source == KnowledgeSource.TICKETS:
                    text_parts = [
                        f"Ticket: {item.get('ticket_id', 'N/A')}",
                        f"Problème: {item.get('title', '')}",
                        f"Description: {item.get('problem_description', '')}",
                        f"Solution: {item.get('solution', '')}",
                        f"Erreurs: {', '.join(item.get('error_codes', []))}"
                    ]
                elif source == KnowledgeSource.ENTERPRISE_DATA:
                    text_parts = [
                        f"Utilisateur: {item.get('email', 'N/A')}",
                        f"Rôle: {item.get('role', 'N/A')}",
                        f"Département: {item.get('department', 'N/A')}",
                        f"Permissions: {json.dumps(item.get('permissions', {}))}",
                        f"Restrictions: {json.dumps(item.get('restrictions', []))}"
                    ]
                else:
                    # Générique: concaténer tous les champs texte
                    text_parts = [
                        f"{k}: {v}" 
                        for k, v in item.items() 
                        if isinstance(v, (str, int, float, bool))
                    ]
                
                content = "\n".join(filter(None, text_parts))
                
                chunk_id = str(item.get(id_field, self._generate_id(content)))
                
                chunk = DocumentChunk(
                    id=chunk_id,
                    content=content,
                    source=source,
                    metadata={
                        "source_file": str(file_path),
                        "original_data": item,
                        "file_type": "json"
                    },
                    created_at=datetime.fromisoformat(item.get("created_at")) if item.get("created_at") else None,
                    updated_at=datetime.fromisoformat(item.get("resolved_at")) if item.get("resolved_at") else None
                )
                chunks.append(chunk)
        
        logger.info(f"Fichier JSON {file_path.name}: {len(chunks)} items")
        return chunks
    
    def process_code_snippets(
        self,
        file_path: Path,
        source: KnowledgeSource = KnowledgeSource.CODE_SNIPPETS
    ) -> List[DocumentChunk]:
        """
        Traite fichiers code (avec préservation contexte)
        """
        content = file_path.read_text(encoding='utf-8')
        language = file_path.suffix.lstrip('.')
        
        # Chunking intelligent pour code
        # Préserve fonctions/classes entières quand possible
        chunks = self._chunk_code(content, language)
        
        doc_chunks = []
        for i, (chunk_type, chunk_content) in enumerate(chunks):
            chunk = DocumentChunk(
                id=f"{file_path.stem}_{i}",
                content=f"```{language}\n{chunk_content}\n```",
                source=source,
                title=f"{file_path.name} - {chunk_type}",
                url=str(file_path),
                metadata={
                    "language": language,
                    "chunk_type": chunk_type,
                    "file_type": "code"
                }
            )
            doc_chunks.append(chunk)
        
        return doc_chunks
    
    def _extract_frontmatter(self, content: str) -> Dict[str, Any]:
        """Extrait YAML frontmatter si présent"""
        if content.startswith('---'):
            try:
                _, frontmatter, body = content.split('---', 2)
                # Parsing simple YAML-like
                metadata = {}
                for line in frontmatter.strip().split('\n'):
                    if ':' in line:
                        key, value = line.split(':', 1)
                        metadata[key.strip()] = value.strip().strip('"\'')
                
                # Conversion dates
                if 'date' in metadata:
                    try:
                        metadata['created_at'] = datetime.fromisoformat(
                            metadata['date'].replace('Z', '+00:00')
                        )
                    except:
                        pass
                
                return metadata
            except:
                pass
        return {}
    
    def _split_by_headers(self, content: str) -> List[tuple]:
        """Divise contenu par titres Markdown (##)"""
        # Supprime frontmatter
        if content.startswith('---'):
            content = content.split('---', 2)[-1]
        
        # Pattern pour titres ## et ###
        pattern = r'^(#{2,3}\s+.+)$'
        parts = re.split(pattern, content, flags=re.MULTILINE)
        
        sections = []
        current_title = ""
        
        for i, part in enumerate(parts):
            if part.startswith('##'):
                current_title = part.strip()
            else:
                content_clean = part.strip()
                if content_clean:
                    sections.append((current_title, content_clean))
        
        # Si pas de sections, tout dans une seule
        if not sections and content.strip():
            sections.append(("", content.strip()))
        
        return sections
    
    def _chunk_text(
        self,
        text: str,
        chunk_size: int = 1000,
        overlap: int = 200
    ) -> List[str]:
        """
        Chunking par paragraphes avec overlap
        Respecte limites de taille tout en préservant sens
        """
        paragraphs = text.split('\n\n')
        chunks = []
        current_chunk = []
        current_size = 0
        
        for para in paragraphs:
            para_size = len(para)
            
            if current_size + para_size > chunk_size and current_chunk:
                # Sauvegarder chunk actuel
                chunks.append('\n\n'.join(current_chunk))
                
                # Overlap: garder derniers paragraphes
                overlap_text = '\n\n'.join(current_chunk[-2:]) if len(current_chunk) > 1 else current_chunk[-1]
                overlap_paras = overlap_text.split('\n\n')
                
                current_chunk = overlap_paras + [para]
                current_size = sum(len(p) for p in current_chunk)
            else:
                current_chunk.append(para)
                current_size += para_size
        
        # Dernier chunk
        if current_chunk:
            chunks.append('\n\n'.join(current_chunk))
        
        return chunks
    
    def _chunk_code(self, content: str, language: str) -> List[tuple]:
        """
        Chunking spécifique pour code
        Essaye de préserver fonctions/classes
        """
        chunks = []
        
        # Pattern pour fonctions Python
        if language in ['py', 'python']:
            func_pattern = r'(def\s+\w+\s*\([^)]*\)[^:]*:(?:\n(?:    .+|\n))+)'
            matches = re.finditer(func_pattern, content, re.MULTILINE)
            
            last_end = 0
            for match in matches:
                # Contenu avant fonction
                if match.start() > last_end:
                    pre_content = content[last_end:match.start()].strip()
                    if pre_content:
                        chunks.append(("header", pre_content))
                
                # Fonction
                chunks.append(("function", match.group(0)))
                last_end = match.end()
            
            # Reste
            if last_end < len(content):
                remaining = content[last_end:].strip()
                if remaining:
                    chunks.append(("footer", remaining))
        
        else:
            # Chunking générique par lignes pour autres langages
            lines = content.split('\n')
            chunk_size = 50  # lignes
            
            for i in range(0, len(lines), chunk_size):
                chunk_lines = lines[i:i + chunk_size]
                chunks.append((f"block_{i//chunk_size}", '\n'.join(chunk_lines)))
        
        return chunks if chunks else [("full", content)]
    
    def _generate_chunk_id(self, *parts) -> str:
        """Génère ID unique pour chunk"""
        content = '|'.join(str(p) for p in parts)
        return hashlib.md5(content.encode()).hexdigest()[:16]
    
    def _generate_id(self, content: str) -> str:
        """Génère ID à partir de contenu"""
        return hashlib.md5(content.encode()).hexdigest()[:16]


class BatchDocumentLoader:
    """
    Chargeur batch pour indexer répertoire complet
    """
    
    def __init__(self, processor: DocumentProcessor):
        self.processor = processor
    
    async def load_directory(
        self,
        directory: Path,
        source_type: KnowledgeSource
    ) -> List[DocumentChunk]:
        """
        Charge tous les documents d'un répertoire
        """
        all_chunks = []
        directory = Path(directory)
        
        # Mapping extensions vers méthodes
        handlers = {
            '.md': self.processor.process_markdown_file,
            '.markdown': self.processor.process_markdown_file,
            '.json': lambda p, s: self.processor.process_json_file(p, s),
            '.py': self.processor.process_code_snippets,
            '.js': self.processor.process_code_snippets,
            '.ts': self.processor.process_code_snippets,
            '.yaml': self.processor.process_markdown_file,
            '.yml': self.processor.process_markdown_file,
        }
        
        for file_path in directory.rglob('*'):
            if file_path.is_file():
                ext = file_path.suffix.lower()
                
                if ext in handlers:
                    try:
                        chunks = handlers[ext](file_path, source_type)
                        all_chunks.extend(chunks)
                        logger.info(f"✓ {file_path.relative_to(directory)}")
                    except Exception as e:
                        logger.error(f"✗ {file_path}: {e}")
        
        logger.info(f"Total chargé: {len(all_chunks)} chunks depuis {directory}")
        return all_chunks