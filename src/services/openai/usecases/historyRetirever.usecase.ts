import { IAISession, IMessage } from '@dupin/mongoose';
import { Document } from 'mongoose';
import { ChatCompletionMessage, ChatCompletionRole } from 'openai/resources';
import { IDataPaginator } from '../../../common/types';
import { MessageDAO } from '../../dao/message/message.dao';

export class HistoryRetriever {
  constructor(private readonly messageDao: MessageDAO) {}

  getString = async (session: IAISession): Promise<ChatCompletionMessage[]> => {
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
}
