import { parseAIResponseQuestions } from "../../../services/prompts/parsers";

describe("Questions ai parser", () => {
    type QuestionParserResponse = {
        reasoning: string | null,
        questions: string[] | false
    }
    
    it("incorrect input format should return questions false", () => {
        const input = `["Pregunta 1", "Pregunta 2", "Pregunta 3"]`
        const expected: QuestionParserResponse = {
            questions: false,
            reasoning: null
        }

        const response = parseAIResponseQuestions(input);
        expect(response).toEqual(expected)
    })

    it("should return questions", () => {
        const input = `Reasoning: Razonamiento\nResponse: ["Pregunta 1", "Pregunta 2", "Pregunta 3"]\n`
        const expected: QuestionParserResponse = {
            questions: ["Pregunta 1", "Pregunta 2", "Pregunta 3"],
            reasoning: "Razonamiento"
        }

        const response = parseAIResponseQuestions(input);
        expect(response).toEqual(expected)
    })

    it("invalid json ", () => {
        const spyError = jest.spyOn(global.console, 'error')

        const input = `Reasoning: Razonamiento\nResponse: ["Pregunta 1", "Pregunta 2", "Pregunta 3"\n`
        const expected: QuestionParserResponse = {
            questions: false,
            reasoning: null
        }
        const response = parseAIResponseQuestions(input);
        expect(spyError).toBeCalled();
        expect(spyError).toBeCalledTimes(1);
        expect(spyError).toBeCalledWith('Error parsing JSON question response. No questions selected.')
        expect(response).toEqual(expected)
        spyError.mockClear()
    })

    it("valid json with special characters should should be json parse error", () => {
        const spyError = jest.spyOn(global.console, 'error')

        const input = `Reasoning: Razonamiento\nResponse: ["Pregunta 1\t\t\t", "Pregunta 2\t\n", "Pregunta 3\r\n"]\n`
        const expected: QuestionParserResponse = {
            questions: false,
            reasoning: null
        }
        const response = parseAIResponseQuestions(input);
        expect(spyError).toBeCalled();
        expect(spyError).toBeCalledTimes(1);
        expect(spyError).toBeCalledWith('Error parsing JSON question response. No questions selected.')
        expect(response).toEqual(expected)
        spyError.mockClear()
    })
})