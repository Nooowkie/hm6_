import { Button, Card, Form, Input, message, Select, Upload, Space, Image } from "antd";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { categoryApi } from "../../../features/category/api/categoryApi";
import { productApi } from "../../../features/products/api/productApi";

function getBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

export function ProductForm() {

    const { id } = useParams()
    const isEdit = Boolean(id)
    const [form] = Form.useForm();
    const navigate = useNavigate();
    const [cats, setCats] = useState([])
    const [loading, setLoading] = useState(!!isEdit)
    const [images, setImages] = useState([]) // { uid, name, url, isMain }

    useEffect(() => { (async () => setCats(await categoryApi.list()))(); }, [])

    useEffect(() => {
        if (!isEdit) return;
        (async () => {
            try {
                const p = await productApi.byId(id);
                form.setFieldsValue({ title: p.title, description: p.description, categoriesId: p.categoriesId});
                // prepare images list from product: p.image + p.images
                const gallery = [p.image, ...(p.images || [])].filter(Boolean);
                const mapped = gallery.map((url, idx) => ({ uid: `exist-${idx}-${Date.now()}`, name: `image-${idx}`, url, isMain: idx === 0 }));
                setImages(mapped);
            }
            finally { setLoading(false)}
        })()
    }, [isEdit, id, form])

    const onFinish = async (values) => {
        try {
            // prepare images payload: main image in image, rest in images
            const main = images.find(i => i.isMain) || images[0];
            const others = images.filter(i => i !== main);
            const payload = {
                ...values,
                image: main ? main.url : null,
                images: others.map(i => i.url)
            }
            if (isEdit) await productApi.update(id, payload)
            else await productApi.create(payload)
            message.success(isEdit ? 'Товар обновлен' : 'Товар создан')
            navigate('/shop')
        } catch (e) {
            message.error('Ошибка сохранения')
        }
    }

    const beforeUpload = async (file) => {
        const url = await getBase64(file);
        const newItem = { uid: `${Date.now()}-${Math.random()}`, name: file.name, url, isMain: images.length === 0 };
        setImages(prev => [...prev, newItem]);
        // prevent default upload
        return false;
    }

    const removeImage = (uid) => {
        setImages(prev => {
            const next = prev.filter(i => i.uid !== uid);
            // if removed main, set first as main
            if (!next.some(i => i.isMain) && next.length) next[0].isMain = true;
            return next;
        })
    }

    const makeMain = (uid) => {
        setImages(prev => prev.map(i => ({ ...i, isMain: i.uid === uid })));
    }

    return (
        <div style={{padding: 24}}>
            <Card loading={loading} title={isEdit ? 'Редактировать товар' : 'Создать товар'}>
                <Form form={form} layout="vertical" onFinish={onFinish}>
                    <Form.Item label="Название" name={"title"} rules={[{required: true, message: 'Введите название'}]}>
                        <Input />
                    </Form.Item>
                    <Form.Item label="Описание" name={"description"} rules={[{required: true, message: 'Введите описание'}]}>
                        <Input.TextArea rows={4} />
                    </Form.Item>
                    <Form.Item label="Категория" name={"categoriesId"} rules={[{required: true, message: 'Выберите категорию'}]}>
                        <Select options={cats.map(c => ({ value: c.id, label: c.title}))} />
                    </Form.Item>

                    <Form.Item label="Фотографии">
                        <Upload
                            listType="picture"
                            multiple
                            beforeUpload={beforeUpload}
                            showUploadList={false}
                        >
                            <Button>Загрузить фото</Button>
                        </Upload>
                        <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {images.map(img => (
                                <div key={img.uid} style={{ width: 120, border: img.isMain ? '2px solid #1890ff' : '1px solid #eee', padding: 6, borderRadius: 4, textAlign: 'center' }}>
                                    <Image src={img.url} width={100} height={80} style={{ objectFit: 'cover' }} />
                                    <div style={{ marginTop: 6, display: 'flex', gap: 6, justifyContent: 'center' }}>
                                        {!img.isMain && <Button size="small" onClick={() => makeMain(img.uid)}>Сделать главной</Button>}
                                        <Button size="small" danger onClick={() => removeImage(img.uid)}>Удалить</Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div style={{ marginTop: 8, color: 'rgba(0,0,0,0.45)' }}>Выберите главное фото — оно будет отображаться в карточке товара.</div>
                    </Form.Item>

                    <Form.Item>
                        <Button type="primary" htmlType="submit">Сохранить</Button>
                        <Button style={{marginLeft: 8}} onClick={() => navigate('/shop')}>Отмена</Button>
                    </Form.Item>
                </Form>
            </Card>
        </div>
    )
}