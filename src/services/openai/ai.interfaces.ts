export interface IGeneratedResponse {
    success: boolean;
    data: string | boolean;
    score: number;
}

export interface IContextResponses {
    condition: string;
    response: string | boolean;
}

export interface IDetermineCategoryResponse {
    success: boolean;
    category: string | null;
}