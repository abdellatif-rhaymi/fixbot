import { Coordinates } from '../shared/types';
export declare class OverlayManager {
    private shadowHost;
    private shadowRoot;
    private canvas;
    private ctx;
    private isActive;
    private resizeObserver;
    private currentAnnotations;
    constructor();
    private init;
    injectOverlay(): Promise<void>;
    private getStyles;
    highlightElement(selector?: string, coordinates?: Coordinates, label?: string, color?: string, duration?: number): Promise<void>;
    drawArrow(from: Coordinates, to: Coordinates, curve?: boolean): Promise<void>;
    clearAnnotations(): void;
    showToast(message: string, duration?: number): void;
    showListeningIndicator(): void;
    hideListeningIndicator(): void;
    handleMessage(message: any): Promise<any>;
    private resizeCanvas;
    private handleResize;
    private handleScroll;
    destroy(): void;
}
//# sourceMappingURL=overlay-manager.d.ts.map