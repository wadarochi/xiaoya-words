import type { AiGrammarAssist, AiWordAssist } from '../types';

export async function requestWordAssist(params: {
  word: string;
  meaning?: string;
  context?: string;
}): Promise<AiWordAssist> {
  const response = await fetch('/api/ai/word-assist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `请求失败 (${response.status})`);
  }

  return {
    word: params.word,
    mnemonic: data.mnemonic || '',
    rootAnalysis: data.rootAnalysis || '',
    usageTip: data.usageTip || '',
    examples: Array.isArray(data.examples) ? data.examples : [],
    synonyms: Array.isArray(data.synonyms) ? data.synonyms : [],
    generatedAt: new Date().toISOString(),
  };
}

export async function requestArticleGrammar(params: {
  sentence: string;
  articleTitle?: string;
}): Promise<AiGrammarAssist> {
  const response = await fetch('/api/ai/article-grammar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `请求失败 (${response.status})`);
  }

  return {
    sentence: params.sentence,
    translation: data.translation || '',
    structure: data.structure || '',
    grammarPoints: Array.isArray(data.grammarPoints) ? data.grammarPoints : [],
    keyVocabulary: Array.isArray(data.keyVocabulary) ? data.keyVocabulary : [],
    generatedAt: new Date().toISOString(),
  };
}
