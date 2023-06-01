export interface IGeneratedResponse {
    success: boolean;
    data: string | boolean | any;
    score: number;
    currentWaiterError?: boolean;
}

export interface IContextResponses {
    condition: string;
    response: string | boolean;
}

export interface IDetermineCategoryResponse {
    success: boolean;
    category: string | null;
}