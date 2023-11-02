import { IAISession, IMessage } from '@dupin/mongoose';
import { Document } from 'mongoose';
import { ChatCompletionMessage, ChatCompletionRole } from 'openai/resources';
import { IDataPaginator } from '../../../common/types';
import { MessageDAO } from '../../dao/message/message.dao';

export class HistoryRetriever {
  constructor(private readonly messageDao: MessageDAO) {}

  getChatCompletionMessages = async (session: IAISession): Promise<ChatCompletionMessage[]> => {
    const getLastMessages: IDataPaginator<Document<IMessage>> =
      await this.messageDao.getLastConversationMessages(
        session.conversationUuid,
        0,
        10
      );
    const generateUserQAndAList: ChatCompletionMessage[] | any =
      getLastMessages.data.reverse().map((i: any) => {
        const role: ChatCompletionRole = i.fromMe ? 'assistant' : 'user';
        const content: string = i.content;
        return {
          role,
          content,
        };
      });
    return generateUserQAndAList;
  };

  stringFormat = async (session: IAISession, maxMessages: number = 10, maxCharactersPerMessage?: number): Promise<string> => {
    const getLastMessages: IDataPaginator<Document<IMessage>> =
      await this.messageDao.getLastConversationMessages(
        session.conversationUuid,
        0,
        maxMessages
      );
    const generateUserQAndAList: ChatCompletionMessage[] | any =
      getLastMessages.data.reverse().map((i: any) => {
        const role: ChatCompletionRole = i.fromMe ? 'assistant' : 'user';
        const content: string = i.content;
        return {
          role,
          content: maxCharactersPerMessage ? content.substring(0, maxCharactersPerMessage) + '...' : content,
        };
      });
    let historyChain = ''
    generateUserQAndAList.forEach((message: ChatCompletionMessage) => {
      historyChain += `${message.role}: ${message.content}\n`
    })
    return historyChain;
  };
}
