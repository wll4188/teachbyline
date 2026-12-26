'use strict';

// Invented examples for a record shop. Test lines never enter training.
const samples = {
  en: {
    eventLabel: ['Events','Live jazz this weekend\nWho plays on Sundays?'],
    labels: [
      ['Shipping', 'Where is my parcel?\nMy order hasn’t arrived\nCan you send a tracking number?\nHow long does shipping take?'],
      ['Returns', 'Can I return a damaged record?\nI need a refund\nHow do I exchange a scratched album?\nMy refund is late'],
      ['Stock', 'Is the vinyl in stock?\nWhen will you restock the blue pressing?\nDo you have any copies left?\nIs the album sold out?']
    ],
    tests: 'My parcel has no tracking number\nPlease refund this order\nAny vinyl copies left?\nDo you play jazz on Sundays?'
  },
  zh: {
    eventLabel: ['店内活动','周日有爵士乐演出吗\n店里下次办活动是什么时候'],
    labels: [
      ['物流', '我的快递到哪里了\n包裹还没收到\n麻烦发一下物流单号\n什么时候发货'],
      ['退换', '唱片有划痕想换货\n怎么申请退款\n退款还没到账\n能退货吗'],
      ['库存', '黑胶唱片还有库存吗\n蓝色版本什么时候补货\n还有现货吗\n这张专辑卖完了吗']
    ],
    tests: '能查一下我的快递单号吗\n申请退款要多久\n蓝色版本有现货吗\n周日店里会放爵士乐吗'
  }
};
if (typeof module !== 'undefined') module.exports = samples;
