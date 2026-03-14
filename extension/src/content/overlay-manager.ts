import { Annotation, Coordinates, ElementInfo } from '../shared/types';
import { ANNOTATION_DEFAULTS } from '../shared/constants';
import { MESSAGE_TYPES } from '../shared/messaging';

export class OverlayManager {
  private shadowHost: HTMLElement | null = null;
  private shadowRoot: ShadowRoot | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private isActive: boolean = false;
  private resizeObserver: ResizeObserver | null = null;
  private currentAnnotations: Map<string, HTMLElement> = new Map();

  constructor() {
    this.init();
  }

  private init(): void {
    // Listen for messages from background script
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message).then(sendResponse).catch(err => {
        sendResponse({ success: false, error: err.message });
      });
      return true; // Keep channel open for async
    });

    // Handle window resize
    window.addEventListener('resize', () => this.handleResize());
    window.addEventListener('scroll', () => this.handleScroll(), true);
  }

  public async injectOverlay(): Promise<void> {
    if (this.shadowHost) return;

    // Remove any existing overlay
    const existing = document.getElementById('fixbot-overlay-host');
    if (existing) existing.remove();

    // Create shadow host
    this.shadowHost = document.createElement('div');
    this.shadowHost.id = 'fixbot-overlay-host';
    
    // Attach closed shadow DOM for maximum isolation
    this.shadowRoot = this.shadowHost.attachShadow({ mode: 'closed' });

    // Inject HTML structure with CSS
    this.shadowRoot.innerHTML = `
      <style>
        ${this.getStyles()}
      </style>
      <div class="fixbot-overlay-container">
        <canvas class="annotation-canvas"></canvas>
        <svg class="fixbot-arrow-svg">
          <defs>
            <marker id="fixbot-arrowhead" markerWidth="10" markerHeight="7" 
                    refX="9" refY="3.5" orient="auto">
              <polygon points="0 0, 10 3.5, 0 7" fill="#FF6B35" />
            </marker>
          </defs>
        </svg>
        <div class="annotations-layer"></div>
      </div>
    `;

    document.body.appendChild(this.shadowHost);
    
    // Initialize canvas
    this.canvas = this.shadowRoot.querySelector('.annotation-canvas');
    this.ctx = this.canvas?.getContext('2d') || null;
    this.resizeCanvas();
    
    // Observe DOM changes
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(document.body);
    
    this.isActive = true;
    console.log('FixBot: Overlay injected');
  }

  private getStyles(): string {
    return `
      :host { all: initial; }
      .fixbot-overlay-container {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 2147483647;
        overflow: hidden;
      }
      .annotation-canvas {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
      }
      .annotations-layer {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
      }
      .fixbot-highlight {
        position: absolute;
        border: 3px solid #FF6B35;
        border-radius: 4px;
        box-shadow: 0 0 0 9999px rgba(0,0,0,0.4), 0 0 20px rgba(255,107,53,0.6);
        pointer-events: none;
        animation: fixbot-pulse 2s ease-in-out infinite;
      }
      .fixbot-highlight-label {
        position: absolute;
        top: -35px;
        left: 0;
        background: #FF6B35;
        color: white;
        padding: 6px 12px;
        border-radius: 6px;
        font-family: system-ui, sans-serif;
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        pointer-events: none;
      }
      @keyframes fixbot-pulse {
        0%, 100% { box-shadow: 0 0 0 9999px rgba(0,0,0,0.4), 0 0 20px rgba(255,107,53,0.6); }
        50% { box-shadow: 0 0 0 9999px rgba(0,0,0,0.4), 0 0 40px rgba(255,107,53,0.9); }
      }
      .fixbot-arrow-svg {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        overflow: visible;
      }
      .fixbot-arrow-path {
        fill: none;
        stroke: #FF6B35;
        stroke-width: 4;
        stroke-linecap: round;
        marker-end: url(#fixbot-arrowhead);
      }
    `;
  }

  public async highlightElement(
    selector?: string,
    coordinates?: Coordinates,
    label?: string,
    color: string = ANNOTATION_DEFAULTS.HIGHLIGHT_COLOR,
    duration: number = ANNOTATION_DEFAULTS.HIGHLIGHT_DURATION
  ): Promise<void> {
    await this.injectOverlay();
    
    let rect: DOMRect | undefined;
    let element: Element | null = null;

    // Try to find element by selector
    if (selector) {
      element = document.querySelector(selector);
      if (element) {
        rect = element.getBoundingClientRect();
        // Scroll into view smoothly
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    // Fallback to coordinates
    if (!rect && coordinates) {
      rect = new DOMRect(
        coordinates.x,
        coordinates.y,
        coordinates.width || 200,
        coordinates.height || 40
      );
    }

    if (!rect) {
      console.error('FixBot: No element or coordinates provided for highlight');
      return;
    }

    // Create highlight
    const annotationsLayer = this.shadowRoot!.querySelector('.annotations-layer');
    const highlightId = `highlight-${Date.now()}`;
    const highlight = document.createElement('div');
    highlight.id = highlightId;
    highlight.className = 'fixbot-highlight';
    highlight.style.cssText = `
      left: ${rect.left + window.scrollX}px;
      top: ${rect.top + window.scrollY}px;
      width: ${rect.width}px;
      height: ${rect.height}px;
      border-color: ${color};
      box-shadow: 0 0 0 9999px rgba(0,0,0,0.4), 0 0 20px ${color}99;
    `;

    // Add label
    if (label) {
      const labelEl = document.createElement('div');
      labelEl.className = 'fixbot-highlight-label';
      labelEl.textContent = label;
      labelEl.style.background = color;
      highlight.appendChild(labelEl);
    }

    annotationsLayer!.appendChild(highlight);
    this.currentAnnotations.set(highlightId, highlight);

    // Auto-remove after duration
    setTimeout(() => {
      highlight.remove();
      this.currentAnnotations.delete(highlightId);
    }, duration);

    console.log(`FixBot: Highlighted element at (${rect.left}, ${rect.top})`);
  }

  public drawArrow(
    from: Coordinates,
    to: Coordinates,
    curve: boolean = true
  ): Promise<void> {
    return new Promise((resolve) => {
      if (!this.shadowRoot) {
        resolve();
        return;
      }

      const svg = this.shadowRoot.querySelector('.fixbot-arrow-svg');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.classList.add('fixbot-arrow-path');

      // Calculate path
      let d: string;
      if (curve) {
        // Quadratic bezier curve
        const midX = (from.x + to.x) / 2;
        const midY = Math.min(from.y, to.y) - 50;
        d = `M ${from.x} ${from.y} Q ${midX} ${midY} ${to.x} ${to.y}`;
      } else {
        d = `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
      }

      path.setAttribute('d', d);
      svg!.appendChild(path);

      // Animate drawing
      const length = (path as SVGPathElement).getTotalLength();
      path.style.strokeDasharray = `${length}`;
      path.style.strokeDashoffset = `${length}`;
      
      path.animate([
        { strokeDashoffset: length },
        { strokeDashoffset: 0 }
      ], {
        duration: 800,
        easing: 'ease-out',
        fill: 'forwards'
      }).onfinish = () => resolve();
    });
  }

  public clearAnnotations(): void {
    if (!this.shadowRoot) return;

    // Clear DOM annotations
    const annotationsLayer = this.shadowRoot.querySelector('.annotations-layer');
    if (annotationsLayer) {
      annotationsLayer.innerHTML = '';
    }
    this.currentAnnotations.clear();

    // Clear canvas
    if (this.ctx && this.canvas) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    // Clear SVG arrows
    const svg = this.shadowRoot.querySelector('.fixbot-arrow-svg');
    const paths = svg?.querySelectorAll('.fixbot-arrow-path');
    paths?.forEach(p => p.remove());

    console.log('FixBot: All annotations cleared');
  }

  public showToast(message: string, duration: number = 5000): void {
    if (!this.shadowRoot) return;

    const container = this.shadowRoot.querySelector('.fixbot-overlay-container');
    const toast = document.createElement('div');
    toast.className = 'fixbot-toast';
    toast.textContent = message;
    
    container!.appendChild(toast);

    setTimeout(() => toast.remove(), duration);
  }

  public showListeningIndicator(): void {
    if (!this.shadowRoot) return;
    
    // Remove existing indicator
    const existing = this.shadowRoot.querySelector('.fixbot-listening');
    if (existing) existing.remove();

    const indicator = document.createElement('div');
    indicator.className = 'fixbot-listening';
    indicator.innerHTML = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
        <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
        <line x1="12" y1="19" x2="12" y2="23"></line>
        <line x1="8" y1="23" x2="16" y2="23"></line>
      </svg>
    `;
    
    this.shadowRoot.querySelector('.fixbot-overlay-container')!.appendChild(indicator);
  }

  public hideListeningIndicator(): void {
    if (!this.shadowRoot) return;
    const indicator = this.shadowRoot.querySelector('.fixbot-listening');
    if (indicator) indicator.remove();
  }

  public async handleMessage(message: any): Promise<any> {
    switch (message.type) {
      case MESSAGE_TYPES.HIGHLIGHT_ELEMENT:
        await this.highlightElement(
          message.payload?.selector,
          message.payload?.coordinates,
          message.payload?.label,
          message.payload?.color,
          message.payload?.duration
        );
        return { success: true };

      case MESSAGE_TYPES.DRAW_ARROW:
        await this.drawArrow(message.payload?.from, message.payload?.to, message.payload?.curve);
        return { success: true };

      case MESSAGE_TYPES.CLEAR_ANNOTATIONS:
        this.clearAnnotations();
        return { success: true };

      case MESSAGE_TYPES.START_SESSION:
        await this.injectOverlay();
        this.showToast('FixBot session started');
        return { success: true };

      case MESSAGE_TYPES.BARGE_IN_DETECTED:
        this.showListeningIndicator();
        return { success: true };

      default:
        return { success: false, error: 'Unknown message type' };
    }
  }

  private resizeCanvas(): void {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  private handleResize(): void {
    this.resizeCanvas();
    // Reposition annotations if needed
  }

  private handleScroll(): void {
    // Update annotation positions on scroll
  }

  public destroy(): void {
    this.clearAnnotations();
    this.resizeObserver?.disconnect();
    this.shadowHost?.remove();
    this.shadowHost = null;
    this.shadowRoot = null;
    this.canvas = null;
    this.ctx = null;
    this.isActive = false;
  }
}