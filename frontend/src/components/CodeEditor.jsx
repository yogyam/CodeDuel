import { Editor } from '@monaco-editor/react';
import { useState, useEffect } from 'react';
import './CodeEditor.css';

const LANGUAGES = [
    { value: 'python', label: 'Python' },
    { value: 'java', label: 'Java' },
    { value: 'cpp', label: 'C++' },
    { value: 'javascript', label: 'JavaScript' }
];

function CodeEditor({ onSubmit, disabled, skeletonCode }) {
    const [code, setCode] = useState('');
    const [language, setLanguage] = useState('python');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [hasUserCode, setHasUserCode] = useState(false); // Track if user has modified code
    const [notice, setNotice] = useState('');

    // Initialize code when problem loads or language changes
    useEffect(() => {
        if (!hasUserCode && skeletonCode && skeletonCode[language]) {
            // Use skeleton code from the problem, unescaping newlines
            setCode(unescapeNewlines(skeletonCode[language]));
        } else if (!hasUserCode) {
            // Fall back to generic starter code if no skeleton provided
            setCode(getStarterCode(language));
        }
    }, [language, skeletonCode, hasUserCode]);

    const handleSubmit = async () => {
        if (!code.trim()) {
            setNotice('Write a solution before you submit.');
            return;
        }

        setNotice('');
        setIsSubmitting(true);
        try {
            await onSubmit(code, language);
        } finally {
            setTimeout(() => setIsSubmitting(false), 2000);
        }
    };

    const handleLanguageChange = (newLang) => {
        // Only switch if user hasn't written code yet
        if (!hasUserCode || window.confirm('Switch language? Your current code will be replaced with starter code.')) {
            setLanguage(newLang);
            setHasUserCode(false); // Reset to allow new skeleton code
        }
    };

    const handleCodeChange = (value) => {
        setCode(value || '');
        setNotice('');
        if (value && value.trim()) {
            setHasUserCode(true); // User has started editing
        }
    };

    return (
        <div className="editor on-slab">
            <div className="editor-bar">
                <label className="editor-language">
                    <span className="editor-language-label">Language</span>
                    <select
                        value={language}
                        onChange={(e) => handleLanguageChange(e.target.value)}
                        disabled={disabled || isSubmitting}
                    >
                        {LANGUAGES.map(lang => (
                            <option key={lang.value} value={lang.value}>{lang.label}</option>
                        ))}
                    </select>
                </label>

                {notice && <span className="editor-notice" role="alert">{notice}</span>}

                <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={disabled || isSubmitting}
                    className="btn editor-submit"
                >
                    {isSubmitting ? (
                        <>
                            <span className="spinner" />
                            Running tests…
                        </>
                    ) : (
                        'Submit solution'
                    )}
                </button>
            </div>

            <div className="editor-body">
                <Editor
                    height="100%"
                    language={getMonacoLanguage(language)}
                    value={code}
                    onChange={handleCodeChange}
                    beforeMount={defineEditorTheme}
                    theme="codeduel"
                    loading={<span className="editor-loading">Loading editor…</span>}
                    options={{
                        minimap: { enabled: false },
                        fontSize: 14,
                        fontFamily: "'JetBrains Mono Variable', ui-monospace, Menlo, monospace",
                        lineHeight: 22,
                        padding: { top: 14, bottom: 14 },
                        scrollBeyondLastLine: false,
                        wordWrap: 'on',
                        automaticLayout: true,
                        tabSize: 4,
                        renderLineHighlight: 'line',
                    }}
                />
            </div>
        </div>
    );
}

// Matches the editor to the dark slab it sits in
function defineEditorTheme(monaco) {
    monaco.editor.defineTheme('codeduel', {
        base: 'vs-dark',
        inherit: true,
        rules: [],
        colors: {
            'editor.background': '#15172B',
            'editor.lineHighlightBackground': '#1F2240',
            'editorLineNumber.foreground': '#5E6285',
            'editorLineNumber.activeForeground': '#C9CBE0',
            'editorGutter.background': '#15172B',
            'editorCursor.foreground': '#FFFFFF',
            'editor.selectionBackground': '#2B50FF66',
            'scrollbarSlider.background': '#FFFFFF1F',
            'scrollbarSlider.hoverBackground': '#FFFFFF33',
        },
    });
}

// Utility function to handle escaped newlines from backend
const unescapeNewlines = (str) => {
    if (!str) return '';
    // Replace literal \n with actual newlines, and \t with tabs
    return str.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
};

// Helper functions
function getMonacoLanguage(lang) {
    const mapping = {
        'cpp': 'cpp',
        'c': 'c',
        'java': 'java',
        'python': 'python',
        'javascript': 'javascript'
    };
    return mapping[lang] || 'python';
}

function getStarterCode(language) {
    const templates = {
        python: `# Read input
n = int(input())

# Your solution here
result = n

# Print output
print(result)`,

        java: `import java.util.Scanner;

public class Solution {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        
        // Your solution here
        int result = n;
        
        System.out.println(result);
    }
}`,

        cpp: `#include <iostream>
using namespace std;

int main() {
    int n;
    cin >> n;
    
    // Your solution here
    int result = n;
    
    cout << result << endl;
    return 0;
}`,

        javascript: `// Read input
const readline = require('readline');
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

rl.on('line', (line) => {
    const n = parseInt(line);
    
    // Your solution here
    const result = n;
    
    console.log(result);
    rl.close();
});`
    };

    return templates[language] || templates.python;
}

export default CodeEditor;
