import { BankLayout } from "@/components/BankLayout";
import Link from "next/link";
import styles from "./docs.module.css";

const paymentExample = `POST https://zoubank.resonite.love/api/payments
Authorization: Bearer <アプリ用APIキー>
Content-Type: application/json

{
  "reference": "cfec77cb-665b-4e64-bb53-a9cf225413ac",
  "payerAuthId": "<KokoAuth ID>",
  "title": "季節大会 エントリー",
  "description": "1回分の参加費です。報酬は大会終了後に精算します。",
  "stake": 100,
  "rewardLimit": 500,
  "bonusPercent": 0
}`;

const paymentEndpoints = [
  ["GET", "/payments/application", "アプリと上限を確認", "アプリキー"],
  ["POST", "/payments", "支払い依頼を作成・再取得", "アプリキー"],
  [
    "GET",
    "/payments/{id}",
    "自分の支払いの状態を取得",
    "アプリキー / 本人のCookie",
  ],
  [
    "POST",
    "/payments/{id}/approve",
    "選択した口座から支払う",
    "本人のCookie + Origin",
  ],
  [
    "POST",
    "/payments/{id}/start",
    "支払い済みの依頼を開始済みにする",
    "アプリキー",
  ],
  ["POST", "/payments/{id}/settle", "報酬を精算する", "アプリキー"],
  ["POST", "/payments/{id}/cancel", "未払いの依頼を取り消す", "アプリキー"],
  ["POST", "/payments/{id}/refund", "支払額を返金する", "アプリキー"],
];

export default function DocsPage() {
  return (
    <BankLayout
      title="開発者向けドキュメント"
      description="認証・口座・送金・支払い連携の使い方"
      publicPage
    >
      <div className={styles.layout}>
        <nav className={styles.contents} aria-label="ドキュメントの目次">
          <a href="#overview">はじめに</a>
          <a href="#auth">認証</a>
          <a href="#accounts">口座と送金</a>
          <a href="#keys">APIキーとBOT権限</a>
          <a href="#payments">支払い連携</a>
          <a href="#authorizations">アプリ登録と支払い許可</a>
          <a href="#lifecycle">承認から精算まで</a>
          <a href="#retries">再送とエラー</a>
          <a href="#statistics">全体統計</a>
          <a href="#specs">OpenAPI</a>
        </nav>
        <article className={styles.article}>
          <section id="overview">
            <h2>はじめに</h2>
            <p>
              🐘銀行は、コミュニティのポイントを管理するサービスです。口座間の送金と、連携サービスでの支払い・報酬の精算に対応しています。
            </p>
            <p>
              公開APIの基点は <code>https://zoubank.resonite.love/api</code>{" "}
              です。このページのAPIパスは、この基点からの相対パスで表記しています。
            </p>
            <p>
              支払い連携にはアプリ登録が必要です。「アプリ」からサービス名・所有口座・戻り先URLを登録すると、アプリ用APIキーを発行できます。USER口座は残高から報酬を支払い、ポイントを発行するBOT口座には管理者の承認が必要です。
            </p>
          </section>
          <section id="auth">
            <h2>認証</h2>
            <p>
              口座の利用者はKokoAuthでログインします。銀行の <code>/login</code>{" "}
              から認証し、戻ってきたトークンを <code>POST /auth</code>{" "}
              に渡すと、銀行のログインCookieが発行されます。
            </p>
            <p>
              支払いの作成・開始・精算は、サービスのサーバーからアプリ用APIキーを使って呼び出します。支払いを承認するのは銀行にログインした本人です。
            </p>
            <pre>
              <code>{`Authorization: Bearer <アプリ用APIキー>`}</code>
            </pre>
            <p>
              アプリ用キーはユーザーの送金用キーとは別です。ブラウザには渡さず、サービスのサーバーで保管してください。ログインしただけでは引き落としは発生しません。
            </p>
          </section>
          <section id="accounts">
            <h2>口座と送金</h2>
            <p>
              <code>GET /user</code> でログイン中の利用者、
              <code>GET /accounts</code>{" "}
              で所有口座を取得します。口座ID、KokoAuth
              ID、支店名と口座番号、Misskeyのアドレスを使った送金先の指定に対応しています。
            </p>
            <p>
              <code>@kokoa@misskey.grid-space.io</code>{" "}
              のようなアドレスは、KokoAuthに連携した利用者のメイン口座に対応します。先頭の
              @
              は省略できます。ぐりすぺとれぞらぶのMisskeyが対象です。送金画面では口座名義・支店名・番号を確認してから送金できます。
            </p>
            <p>
              <code>GET /accounts/resolve?recipient=…</code>{" "}
              で送金先を確認できます。通常の送金APIでは <code>recipientId</code>{" "}
              にMisskeyのアドレスを直接指定することもできます。未連携の利用者や銀行口座がない利用者への送金では、新しい口座を作りません。
            </p>
            <p>
              <code>POST /transaction</code>{" "}
              は通常の送金です。ログインCookie、または送金元のユーザー用APIキーで認証します。同じリクエストの再送を重複排除する機能はありません。
            </p>
            <pre>
              <code>{`POST /transaction
{
  "senderId": "<自分の口座ID>",
  "recipientId": "<送金先の口座ID>",
  "amount": "100",
  "memo": "お礼"
}`}</code>
            </pre>
            <p>
              成功時はHTTP 201で、取引IDを返します。<code>transactionId</code>
              は送金元・送金先の入出金履歴にある <code>id</code>
              と同じ整数です。外部サービスで送金の記録を管理するときに保存してください。
            </p>
            <pre>
              <code>{`{
  "message": "Transaction completed",
  "transactionId": 12345
}`}</code>
            </pre>
            <p>
              サービスの料金を受け取る場合は、次の支払い連携を使うと、本人の承認と重複防止を銀行側で管理できます。
            </p>
          </section>
          <section id="keys">
            <h2>APIキーとBOT権限</h2>
            <p>
              口座管理の「APIキー」から発行・失効できます。キーで使えるのは選択した1口座だけです。キー全体は発行時だけ表示され、銀行はハッシュだけを保存します。
            </p>
            <p>
              <code>account:read</code> は残高・取引履歴の参照、
              <code>transfer:write</code>{" "}
              は送金の権限です。有効期限を設定でき、失効したキーは再利用できません。
            </p>
            <pre>
              <code>{`GET /accounts
Authorization: Bearer zbk_<発行したキー>`}</code>
            </pre>
            <p>
              APIキーによる参照は <code>GET /accounts</code> と{" "}
              <code>GET /accounts/{"{id}"}</code> に対応しています。送金は{" "}
              <code>POST /transaction</code>{" "}
              を使います。キーの管理や口座名義の変更には、本人のブラウザログインが必要です。
            </p>
            <table>
              <thead>
                <tr>
                  <th>口座タイプ</th>
                  <th>動作</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>USER</td>
                  <td>
                    残高から支払います。入金してBotを動かす用途にも使えます。
                  </td>
                </tr>
                <tr>
                  <td>BOT</td>
                  <td>
                    残高を持たず🐘を発行します。受取は焼却されます。管理者の承認が必要です。
                  </td>
                </tr>
                <tr>
                  <td>ADMIN</td>
                  <td>従来の管理用口座です。利用者は作成・昇格できません。</td>
                </tr>
              </tbody>
            </table>
            <p>
              BOT権限は口座管理から申請できます。管理者は <code>/_admin</code>{" "}
              で承認・却下、BOT権限の取り消し、通常口座への指定額の入金を行います。口座タイプが自動で変わることはありません。
              BOTへ変更するときに残高は焼却され、履歴に記録されます。
            </p>
            <p>
              口座一覧の口座名から <code>/_admin/accounts/口座ID</code>{" "}
              を開くと、その口座の取引履歴を確認できます。入金・出金で絞り込め、取引IDや付加データも表示します。閲覧には管理権限が必要です。
            </p>
            <p>
              管理者による入金は <code>requestId</code>{" "}
              で重複を防ぎ、取引IDと管理履歴を残します。同じ入金を再送する場合は、ID・金額・理由を変えないでください。
            </p>
          </section>
          <section id="payments">
            <h2>支払い連携</h2>
            <p>
              サービス側でUUID v4の <code>reference</code>{" "}
              を1件の利用ごとに発行します。同じ利用について再送するときは、この値とリクエスト内容を変えません。
            </p>
            <pre>
              <code>{paymentExample}</code>
            </pre>
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th>項目</th>
                    <th>内容</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <code>reference</code>
                    </td>
                    <td>サービスが発行するUUID v4。同じアプリ内で一意。</td>
                  </tr>
                  <tr>
                    <td>
                      <code>payerAuthId</code>
                    </td>
                    <td>支払う本人のKokoAuth ID。</td>
                  </tr>
                  <tr>
                    <td>
                      <code>title</code>
                    </td>
                    <td>
                      任意の支払い名。1〜120文字・1行。省略時は登録済みサービス名。
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <code>description</code>
                    </td>
                    <td>
                      任意の説明。最大2,000文字・改行可。HTMLやMarkdownとしては表示しません。
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <code>stake</code>
                    </td>
                    <td>支払額。1以上の整数で、アプリの上限以下。</td>
                  </tr>
                  <tr>
                    <td>
                      <code>rewardLimit</code>
                    </td>
                    <td>
                      基本報酬の上限。支払額以上、アプリの報酬上限以下の整数。
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <code>bonusPercent</code>
                    </td>
                    <td>
                      追加報酬なしは0。1・5・25は運営者が追加報酬を許可したアプリで利用できます。
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              作成結果の <code>id</code> を使い、利用者に{" "}
              <code>https://zoubank.resonite.love/payment?id=支払いID</code>{" "}
              を開いてもらいます。支払い名・説明・金額は作成後に変更できません。
            </p>
            <p>
              既存の <code>/game-payments</code> APIと{" "}
              <code>/game-payment</code> 画面も引き続き利用できます。
            </p>
          </section>
          <section id="lifecycle">
            <h2>承認から精算まで</h2>
            <div
              className={styles.states}
              aria-label="未払い、支払い済み、開始済み、精算済みの順に進みます"
            >
              <code>PENDING</code>
              <span aria-hidden="true">→</span>
              <code>PAID</code>
              <span aria-hidden="true">→</span>
              <code>STARTED</code>
              <span aria-hidden="true">→</span>
              <code>SETTLED</code>
            </div>
            <ol>
              <li>
                銀行の確認画面で本人が支払います。この時点で、選択中の口座から支払額を引き落とします。
              </li>
              <li>
                本人がサービスへ戻ります。登録した戻り先URLに、
                <code>reference</code>{" "}
                のクエリが付きます。パラメーター名はアプリ登録時に変更できます。既存アプリの{" "}
                <code>challenge</code> は維持します。
              </li>
              <li>
                サービスのサーバーが銀行APIで <code>PAID</code> を確認し、
                <code>/start</code>{" "}
                を呼んでから利用を開始します。戻り先URLへのアクセスだけでは支払い済みと判断しません。
              </li>
              <li>
                終了時に <code>/settle</code>{" "}
                を呼びます。報酬は、実際に支払った口座へ入金されます。
              </li>
            </ol>
            <pre>
              <code>{`POST /payments/{id}/settle
{ "amount": 200, "bonusCount": 0 }`}</code>
            </pre>
            <p>
              <code>amount</code>{" "}
              は基本報酬です。追加報酬の1単位は、率が1・5なら{" "}
              <code>floor(stake × 率 / 100)</code>、25なら{" "}
              <code>stake / 4</code> です。この単価に <code>bonusCount</code>{" "}
              を掛けて加算します。単位数の意味と結果の検証はサービス側で決めます。追加報酬の回数上限は銀行では設けていません。
            </p>
            <p>
              未払いの取り消しは <code>/cancel</code>
              、支払い済み・開始済みの返金は <code>/refund</code>{" "}
              です。返金額は最初の支払額です。BOTの残高を使わず、元の支払口座へ再発行します。支払いと返金はどちらも利用者の取引履歴に残ります。精算と返金の両方を実行することはできません。
            </p>
            <p>
              支払い依頼の有効期限は15分です。期限切れでは承認できません。銀行は自動でサービスを開始したり、結果を計算したりしません。現在、支払い完了Webhookは提供していません。
            </p>
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th>メソッド</th>
                    <th>パス</th>
                    <th>用途</th>
                    <th>認証</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentEndpoints.map(([method, path, purpose, auth]) => (
                    <tr key={path + method}>
                      <td>
                        <code>{method}</code>
                      </td>
                      <td>
                        <code>{path}</code>
                      </td>
                      <td>{purpose}</td>
                      <td>{auth}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section id="retries">
            <h2>再送とエラー</h2>
            <p>
              応答が途切れた場合は、新しい依頼を作らず、同じIDで状態を確認して再送します。作成・承認・精算は重複して実行されないように管理しています。精算の再送では、最初に送った報酬額と単位数を維持してください。
            </p>
            <ul>
              <li>
                <code>400</code>
                ：項目・金額が不正、または口座残高が不足しています。
              </li>
              <li>
                <code>401</code>：ログインやAPIキーを確認してください。
              </li>
              <li>
                <code>403</code>：承認元のOriginが一致していません。
              </li>
              <li>
                <code>404</code>
                ：対象がないか、その利用者・アプリにはアクセスできません。
              </li>
              <li>
                <code>409</code>
                ：同じ参照IDに別の条件を指定した、期限切れ、または現在の状態では実行できません。
              </li>
            </ul>
          </section>
          <section id="authorizations">
            <h2>アプリ登録と支払い許可</h2>
            <p>
              <Link href="/applications">アプリ登録</Link>
              から発行したAPIキーは、サービスのサーバーだけに保存してください。USER口座を使う場合、支払い承認時に参加費と報酬上限の大きい方を確保します。確保した額は精算・返金まで送金に使えません。追加ボーナスの{" "}
              <code>bonusPercent</code> は0にします。
            </p>
            <ol>
              <li>
                <code>POST /payments</code> で、認証済み利用者のKokoAuth
                IDを指定して支払いを作成します。
              </li>
              <li>
                <code>GET /payments/&#123;id&#125;/authorization</code>{" "}
                で、残り枠・支払元・1回の上限・期限を確認します。
              </li>
              <li>
                枠があれば、サービス内で金額を確認し、
                <code>
                  POST /payments/&#123;id&#125;/approve-with-authorization
                </code>{" "}
                に表示した許可の <code>authorizationId</code> を送ります。
              </li>
              <li>
                初回や枠不足では{" "}
                <code>POST /payment-authorizations/requests</code> に{" "}
                <code>reference</code>・<code>paymentId</code>・
                <code>additionalAmount</code> を送り、返された{" "}
                <code>confirmationUrl</code>{" "}
                を銀行の小窓などで開きます。既存枠への追加は{" "}
                <code>authorizationId</code> も指定します。
              </li>
              <li>
                銀行で本人が承認すると、枠の追加と今回の支払いが一緒に確定します。サービスは支払い状態が{" "}
                <code>PAID</code> になったことをAPIで確認します。
              </li>
            </ol>
            <p>
              初回の上限は <code>perPaymentLimit</code>、有効期間は{" "}
              <code>validDays</code>{" "}
              で指定できます。既存枠への追加では、支払元・1回の上限・期限は変わりません。枠不足ではHTTP
              409を返し、引き落としません。同じ支払いの再送で二重に引き落とすことはありません。
            </p>
            <p>
              返金は消費した枠も一度だけ戻します。報酬では枠は増えません。利用者は
              <Link href="/authorizations">支払い許可</Link>
              から確認・解除できます。許可IDだけでは支払えず、アプリ用キーと本人の同意が必要です。
            </p>
          </section>
          <section id="statistics">
            <h2>全体統計</h2>
            <p>
              <code>GET /statistics?period=30</code> は認証なしで利用できます。
              <code>period</code> は <code>1</code>・<code>30</code>・
              <code>90</code>・<code>365</code>・<code>all</code>{" "}
              に対応しています。
            </p>
            <p>
              日本時間の前日までを日別に集計し、流通量・通常口座数・取引額と件数・発行量・焼却量を返します。
              個人の口座ID・取引明細は含まれません。金額は精度を保つため文字列です。
            </p>
            <p>
              <code>asOf</code> は集計に含まれない最初の時刻です。
              発行・焼却・流通量は、過去の取引と当時の口座タイプから復元します。
              <code>ledgerStartDate</code>{" "}
              は復元対象の開始日です。判定できない値は <code>null</code>{" "}
              になります。
              <code>period=1</code> は昨日1日分を返します。
              通常口座数は現在の口座タイプに基づき、BOT・管理口座を除きます。
              口座数の履歴は <code>accountHistoryStartDate</code> より前が{" "}
              <code>null</code> です。
              移行日は既存口座の作成日が一括設定されているため、その日の新規口座数も{" "}
              <code>null</code> です。結果は5分間キャッシュされます。
            </p>
          </section>
          <section id="specs">
            <h2>OpenAPI</h2>
            <p>
              <a href="/docs/public-statistics.openapi.yaml">全体統計API</a>
            </p>
            <p>
              リクエストとレスポンスの詳細は、仕様ファイルを参照してください。
            </p>
            <ul>
              <li>
                <a href="/docs/payment-authorizations.openapi.yaml">
                  アプリ登録・支払い許可 API
                </a>
              </li>
              <li>
                <a href="/docs/game-payments.openapi.yaml">
                  支払い連携 API 1.5.0
                </a>
              </li>
              <li>
                <a href="/docs/bank-accounts.openapi.yaml">口座・送金先 API</a>
              </li>
              <li>
                <a href="/docs/account-activity.openapi.yaml">
                  口座の集計・通帳 API
                </a>
              </li>
              <li>
                <a href="/docs/bank-login.openapi.yaml">ログイン API</a>
              </li>
              <li>
                <a href="/docs/account-access.openapi.yaml">
                  口座キー・管理 API
                </a>
              </li>
            </ul>
          </section>
        </article>
      </div>
    </BankLayout>
  );
}
