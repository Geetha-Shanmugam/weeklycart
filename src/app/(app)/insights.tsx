import { Insights } from '../../components/Insights';
import { Page, PageHead } from '../../components/ui';

export default function InsightsScreen() {
  return (
    <Page>
      <PageHead title="Insights" subtitle="What you buy, from the items you tick." />
      <Insights />
    </Page>
  );
}
