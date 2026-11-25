/* Defer all downstream workspace wrappers while the separator is captured. */
const splitPanelRender=renderPanel;renderPanel=function(...args){if(terminalSplitDrag){terminalSplitPendingPanel=true;return}return splitPanelRender(...args)};
const splitWorkspaceRefresh=refreshAnalysisWorkspace;refreshAnalysisWorkspace=function(...args){if(terminalSplitDrag){terminalSplitPendingRefresh=true;return}return splitWorkspaceRefresh(...args)};
