import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type {
  IssuedKey,
  IssueTarget,
  LedgerItem,
} from '../specs/NativePatrolAdmin';

export type AdminStackParamList = {
  Home: undefined;
  /** 신청을 읽은 뒤의 확인. fromReissue면 "재발급 대상에서 제외"도 보입니다. */
  Issue: { target: IssueTarget; fromReissue?: boolean };
  Issued: { issued: IssuedKey };
  Reissue: undefined;
  Ledger: undefined;
  Entry: { item: LedgerItem };
  Export: undefined;
  Manage: undefined;
  KeyFile: undefined;
  BackupRestore: undefined;
  ChangePassword: undefined;
};

export type AdminScreenProps<T extends keyof AdminStackParamList> =
  NativeStackScreenProps<AdminStackParamList, T>;
