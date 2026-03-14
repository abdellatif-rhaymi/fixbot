import { ElementInfo } from '../shared/types';
export declare class DOMAnalyzer {
    findErrorElements(): ElementInfo[];
    findEmptyRequiredFields(): ElementInfo[];
    findElementByText(text: string): ElementInfo | null;
    getSelector(element: Element): string;
    private extractElementInfo;
    private isVisible;
}
//# sourceMappingURL=dom-analyzer.d.ts.map