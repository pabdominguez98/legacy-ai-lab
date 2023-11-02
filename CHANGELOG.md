# Change Log

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](http://keepachangelog.com/)
and this project adheres to [Semantic Versioning](http://semver.org/).

## [0.6.3] - 2023-11-02

### Fixed

* Model should be take a default gpt-3.5-turbo-16k when model is null

## [0.6.2] - 2023-11-02

### Added

* Messages comming from socket with a mimeType different to text make's the ai decouple's the message.

## [0.6.1] - 2023-11-02

### Fixed

* Prompts to determine the conversation is finished are fixed. Now ai respond more accurately.

## [0.6.0] - 2023-11-02

### Added

* Add new custom api key feature.
* Add new envs `AI_DEFAULT_REQUEST_COST` and `AI_EMBEDDING_DEFAULT_REQUEST_COST` as fee cost for default requests when a company use their custom apikey from openai.
* Add new price system to match with the new custom api key feature.

## [0.6.0] - 2023-11-02

### Added

* Add new custom api key feature.
* Add new envs `AI_DEFAULT_REQUEST_COST` and `AI_EMBEDDING_DEFAULT_REQUEST_COST` as fee cost for default requests when a company use their custom apikey from openai.
* Add new price system to match with the new custom api key feature.

## [0.5.7] - 2023-10-31

### Refactor

- AMQP PROTOCOL PARAMETER IMPLEMENTATION

## [0.5.6] - 2023-10-27

### Changed

- New environment variable RABBITMQ_HEARTBEAT_INTERVAL default value: `30` (seconds)
- Now reactor reacts when rabbitmq shutdown or error occurs and will be reinstantiate the channel and all queues.
- New event bus. 

## [0.5.5] - 2023-10-27

### Changed

- When `parseAIResponseQuestions` is called, now the json parse error is handled properly.

### Added
- Test to `parseAIResponseQuestions` functionality.

## [0.5.4] - 2023-10-27

### Fixed

- Now ai receive company into `getWelcomeMessage` function into the context service.

## [0.5.3] - 2023-10-27

### Added

- New AIModerationService implementation.
- The moderation service has been added for both input and LLM responses

### Changed

- Now, AI responses are channeled through a single output point, facilitating the implementation of moderation logic across all information outputs.

## [0.5.2] - 2023-10-25

### Added

- Support for store category embeddings and just embedding category when necessary.

## [0.5.1] - 2023-10-25

### Fixed

- [AI] Welcome response now does't respond anymore `undefined`

## [0.5.0] - 2023-10-23

### Added

- Mercadolibre integration and prompts.
  - Meli AI response parser
  - Meli service
- Pricing per K token calculation into embeddings calculation, meli integration and chat service complations.
- Embeddings storage for marketplace contexts

## [0.4.16] - 2023-10-12

### Added

- AI knows what day is it in each request.
- Now contexts have actions to execute in case of appearing

### Changed

- Change conversation ai flow and restrictions on decouple.
- Update dupin modules.

### Fixed

- Now reborn conversations does not perform double welcome messages.

## [0.4.15] - 2023-10-12

### Fix

- Fix AI_CHANNEL_TYPE to AI_MARKETPLACE_TYPE
- Update dupin modules

## [0.4.12] - 2023-10-12

### Fix

- Use string array representation in question retriever prompt to force ai select the entire question string.

## [0.4.10] - 2023-10-11

### Fix

- Uuidv4Fix

## [0.4.9] - 2023-10-11

### Added

- Now the AI when not found questions in a category and metainformation of the session is empty (&& condition) recalculate the second most similar category and try to find questions in it. If it does not find questions in the second category it will decouple conversation.

### Changed

- Improve prompt response to sound more natural and human in a friendly and clear tone.
- Now AI cannot say names of people in the company if the context say that.

## [0.4.8] - 2023-10-10

### Added

- Change the queue of rabbit to accept the marketplace income payload

## [0.4.7] - 2023-10-10

### Added

- Now responses are being created based on reasoning, action, response prompt algorithm. This allows the AI to respond more accurately to the user's request and to be more consistent in its responses.
- `parseAIResponseThinking` function was created to parse the AI response based on the new algorithm.

### Fixed

- Now IA follow intructions more accuratly.
- Goodbye or farewell validation is done when necessary, saving resources and improving performance.
- Minimun similarity values are beign lowered to select categories when the user request is more complex or is not clear enought.

### Changed

- We update the version of the `@dupin/dupin-knex` module from `1.9.44` to the latest version `1.9.47`
- We update the version of the `@dupin/mongoose` module from `0.9.16` to the latest version `0.9.18`

## [0.4.6] - 2023-10-05

### Fixed

- Selection context always return a boolean value, now it returns a `string[]` with the selected context or false if there is no context selected properly.

## [0.4.5] - 2023-10-05

### Fixed

- Fixed promtp to gpt-4 json response

## [0.4.4] - 2023-10-05

### Fixed

- Fixed status message default to 'PROCESSED' in message factory

## [0.4.3] - 2023-10-04

### Fixed

- ESLint was corrected with Prettier. There are no more conflicts in the configuration of both now.

### Changed

- Migrated to version of the `openai@4.11.1` package.
- Made modifications to the API and changes in its interfaces and types.

## [0.4.1] - 2023-10-03

### Added

- [Backoff library](https://www.npmjs.com/package/backoff)
- Custom implementation using the `execWithRetry` function for making requests to the OpenAI API
- Unit tests for Backoff
- Jest configuration
- Husky pre-commit tests

## [0.4.0] - 2023-10-02

### Added

- Crypto service
- Embeddings service

### Changed

- The category on each question request now is revalidate and with embeddings.
- Now chat service have a unique path for conversations wich has been reborn

## [0.3.1] - 2023-09-26

- Add fibonacci backoff algorithm for retries functionality

### Added

## [0.3.0] - 2023-09-22

- Now AI can send context response with files.❗It is still in alpha phase, which may cause it to not send the requested file or to send it more than once in the conversation.
- Type prop force to be a required prop on the IGeneratedResponse interface.
- New prompt to determine if is a farewell message or not.
- The .replace methods on replace string prompts are now globally replaced in the prompt through regex.
- Prompt improvements.

### Added

## [0.2.0] - 2023-09-19

- Now, the AI bids farewell according to the user's message type and the conversation context.
- Based on the AI's response, a 'type' is associated with the RabbitMQ message to determine when the conversation should be closed or detached from the socket service.

### Added

## [0.1.0] - 2023-09-18

- Achieved language matching for AI responses to the user's language.
- Modified the AI request flow for improved efficiency.
- Enhanced AI response accuracy within context and prevention of off-topic responses.
- Updated prompts for an improved user experience.
- Configurations made to the OpenAI query configuration object for better control on the creativity and hallucinations of the ai.
- Update @dupin modules version

## [0.0.11] - 2023-09-1

- Update @dupin modules version

### Update

## [0.0.10] - 2023-08-24

- Change one section to use the dao of mongoose

### BugFixes

## [0.0.9] - 2023-08-24

- Update @dupin modules version

### Update

## [0.0.8] - 2023-08-11

- Modify analyzeResponse and adding a session model storage

### Added

## [0.0.7] - 2023-08-11

- Modify analyzeResponse to accept Falso as a response

### Added
